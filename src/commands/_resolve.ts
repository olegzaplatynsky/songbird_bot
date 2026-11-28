import play from 'play-dl';
import { youtubeDl } from 'youtube-dl-exec';
import type { Track } from '../music/queue.js';

export type ResolveResult =
  | { ok: true; tracks: Track[]; sourceUrl: string }
  | { ok: false; error: string };

function makeTrack(title: string | undefined, url: string, channelName?: string, durationSeconds?: number): Track {
  return {
    title: title?.trim() || url,
    url,
    ...(channelName ? { channelName } : {}),
    ...(durationSeconds ? { durationSeconds } : {}),
  };
}

// ── Spotify (Client Credentials — no user auth needed) ───────────────────────

let _spToken: { value: string; expiresAt: number } | null = null;

async function getSpotifyToken(): Promise<string> {
  if (_spToken && Date.now() < _spToken.expiresAt - 60_000) return _spToken.value;
  const creds = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString('base64');
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${creds}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  const data = await res.json() as { access_token: string; expires_in: number };
  if (!data.access_token) throw new Error('Spotify token request failed');
  _spToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return _spToken.value;
}

async function spFetch(path: string, token: string): Promise<any> {
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

async function spFetchAllTracks(firstUrl: string, token: string, unwrap: (item: any) => any): Promise<any[]> {
  const tracks: any[] = [];
  let url: string | null = firstUrl;
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const page = await res.json() as { items: any[]; next: string | null };
    for (const item of page.items ?? []) {
      const t = unwrap(item);
      if (t?.name) tracks.push(t);
    }
    url = page.next;
  }
  return tracks;
}

async function spTracksToYouTube(spTracks: any[]): Promise<Track[]> {
  const tracks: Track[] = [];
  const BATCH = 5;
  for (let i = 0; i < spTracks.length; i += BATCH) {
    const results = await Promise.all(
      spTracks.slice(i, i + BATCH).map((t: any) => {
        const q = `${t.name} ${t.artists?.[0]?.name ?? ''}`.trim();
        return play.search(q, { limit: 1, source: { youtube: 'video' } }).catch(() => []);
      })
    );
    for (const result of results) {
      const r = result[0];
      if (r?.url) tracks.push(makeTrack(r.title, r.url, r.channel?.name, r.durationInSec ?? undefined));
    }
  }
  return tracks;
}

async function resolveSpotify(url: string, spType: 'track' | 'album' | 'playlist'): Promise<ResolveResult> {
  try {
    const token = await getSpotifyToken();
    const id = new URL(url).pathname.split('/').filter(Boolean).pop()!;

    if (spType === 'track') {
      const sp = await spFetch(`/tracks/${id}`, token);
      const q = `${sp.name} ${sp.artists?.[0]?.name ?? ''}`.trim();
      const results = await play.search(q, { limit: 1, source: { youtube: 'video' } });
      const r = results[0];
      if (!r?.url) return { ok: false, error: `Could not find "${sp.name}" on YouTube` };
      return { ok: true, tracks: [makeTrack(r.title, r.url, r.channel?.name, r.durationInSec ?? undefined)], sourceUrl: url };
    }

    if (spType === 'album') {
      const firstUrl = `https://api.spotify.com/v1/albums/${id}/tracks?limit=50`;
      const spTracks = await spFetchAllTracks(firstUrl, token, t => t);
      const tracks = await spTracksToYouTube(spTracks);
      if (tracks.length === 0) return { ok: false, error: 'No tracks found for this Spotify album' };
      return { ok: true, tracks, sourceUrl: url };
    }

    // playlist
    const firstUrl = `https://api.spotify.com/v1/playlists/${id}/tracks?limit=50`;
    const spTracks = await spFetchAllTracks(firstUrl, token, item => item.track);
    const tracks = await spTracksToYouTube(spTracks);
    if (tracks.length === 0) return { ok: false, error: 'No tracks found for this Spotify playlist' };
    return { ok: true, tracks, sourceUrl: url };

  } catch (err) {
    console.error('Spotify resolve error:', err);
    return { ok: false, error: 'Could not load Spotify content — check SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET' };
  }
}

export async function resolveTracks(query: string): Promise<ResolveResult> {
  const spType = play.sp_validate(query);
  if (spType === 'track' || spType === 'album' || spType === 'playlist') {
    if (!process.env.SPOTIFY_CLIENT_ID || !process.env.SPOTIFY_CLIENT_SECRET) {
      return { ok: false, error: 'Spotify support is not configured on this bot' };
    }
    return resolveSpotify(query, spType);
  }

  if (query.startsWith('https://') || query.startsWith('http://')) {
    const normalizedUrl = query.replace('music.youtube.com', 'www.youtube.com');

    let isPlaylist = false;
    try {
      const u = new URL(normalizedUrl);
      isPlaylist =
        u.pathname === '/playlist' ||
        (u.searchParams.has('list') && !u.searchParams.has('v')) ||
        (normalizedUrl.includes('soundcloud.com') && u.pathname.includes('/sets/'));
    } catch { /* malformed URL */ }

    try {
      if (isPlaylist) {
        type Entry = { title?: string; url?: string; webpage_url?: string; channel?: string; uploader?: string; duration?: number };
        const info = await youtubeDl(normalizedUrl, {
          dumpSingleJson: true, noWarnings: true, flatPlaylist: true, yesPlaylist: true, update: false,
        }) as { entries?: Entry[] };
        const tracks: Track[] = [];
        for (const entry of info.entries ?? []) {
          const url = entry.webpage_url ?? entry.url;
          if (url) tracks.push(makeTrack(entry.title, url, entry.channel ?? entry.uploader, entry.duration ?? undefined));
        }
        return { ok: true, tracks, sourceUrl: normalizedUrl };
      }

      if (play.yt_validate(normalizedUrl) === 'video') {
        try {
          const info = await play.video_basic_info(normalizedUrl);
          return {
            ok: true,
            tracks: [makeTrack(info.video_details.title, normalizedUrl, info.video_details.channel?.name, info.video_details.durationInSec ?? undefined)],
            sourceUrl: normalizedUrl,
          };
        } catch {
          const info = await youtubeDl(normalizedUrl, {
            dumpSingleJson: true, noWarnings: true, noPlaylist: true, update: false,
          }) as { title?: string; channel?: string; uploader?: string; duration?: number };
          return {
            ok: true,
            tracks: [makeTrack(info.title, normalizedUrl, info.channel ?? info.uploader, info.duration ?? undefined)],
            sourceUrl: normalizedUrl,
          };
        }
      }

      const info = await youtubeDl(normalizedUrl, {
        dumpSingleJson: true, noWarnings: true, noPlaylist: true, update: false,
      }) as { title?: string; duration?: number };
      return { ok: true, tracks: [makeTrack(info.title, normalizedUrl, undefined, info.duration ?? undefined)], sourceUrl: normalizedUrl };
    } catch (err) {
      console.error(`Failed to load URL: ${normalizedUrl}`, err);
      return { ok: false, error: 'Could not load that URL' };
    }
  }

  try {
    const results = await play.search(query, { limit: 1, source: { youtube: 'video' } });
    const r = results[0];
    if (!r?.url) return { ok: true, tracks: [], sourceUrl: '' };
    return { ok: true, tracks: [makeTrack(r.title, r.url, r.channel?.name, r.durationInSec ?? undefined)], sourceUrl: r.url };
  } catch (err) {
    console.error(`Search failed for "${query}":`, err);
    return { ok: false, error: 'Search failed, please try again' };
  }
}
