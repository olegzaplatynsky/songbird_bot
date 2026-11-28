import {
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  StreamType,
} from '@discordjs/voice';
import youtubedl from 'youtube-dl-exec';
import play from 'play-dl';
import { queues } from './queue.js';
import { isTrackBlocked } from '../config/filter.js';

const IDLE_LEAVE_MS = 5 * 60 * 1000; // 5 minutes

// Tracks how many times each URL has been retried after a 403 so we don't
// loop forever. Cleared when a stream starts successfully or after 2 retries.
const retryCount = new Map<string, number>();

export function createPlayer(guildId: string) {
  const player = createAudioPlayer();

  player.on(AudioPlayerStatus.Idle, () => {
    const queue = queues.get(guildId);
    if (!queue) return;

    // If the track was already removed by skip/clear/error, don't shift again.
    if (!queue.skipHandled && !queue.loop) {
      const completed = queue.tracks[0];
      if (completed) {
        queue.lastTrack = completed;
        if (queue.loopQueue) {
          // Cycle: move current track to the end
          queue.tracks.push(queue.tracks.shift()!);
        } else {
          // Add to history (most recent first, max 20)
          queue.history.unshift(completed);
          if (queue.history.length > 20) queue.history.pop();
          queue.tracks.shift();
        }
      }
    }
    queue.skipHandled = false;
    delete queue.playStartTime;

    playNext(guildId).catch(console.error);
  });

  // On error, shift the bad track and set skipHandled so the Idle event that
  // fires right after this doesn't double-shift.
  player.on('error', (err) => {
    console.error('Player error:', err);
    const queue = queues.get(guildId);
    if (queue) {
      queue.tracks.shift();
      queue.skipHandled = true;
    }
  });

  return player;
}

export async function playNext(guildId: string) {
  const queue = queues.get(guildId);
  if (!queue) return;

  if (queue.tracks.length === 0) {
    // Autoplay: find a YouTube video similar to the last played track and
    // queue it automatically. Runs only once per empty-queue event so the
    // bot doesn't spiral into infinite adds.
    if (queue.autoplay && queue.lastTrack && queue.autoplayCount < queue.autoplayLimit) {
      try {
        const results = await play.search(queue.lastTrack.title, {
          limit: 5,
          source: { youtube: 'video' },
        });
        // Skip results already in recentUrls or blocked by the content filter.
        queue.recentUrls = queue.recentUrls ?? new Set();
        const suggestion = results.find(r =>
          r.url &&
          !queue.recentUrls!.has(r.url) &&
          !isTrackBlocked(r.title ?? '', r.channel?.name).blocked
        );
        if (suggestion?.title && suggestion?.url) {
          queue.autoplayCount++;
          console.log(`Autoplay (${queue.autoplayCount}/${queue.autoplayLimit}): queuing "${suggestion.title}"`);
          queue.tracks.push({ title: suggestion.title, url: suggestion.url, ...(suggestion.channel?.name ? { channelName: suggestion.channel.name } : {}) });
          queue.recentUrls.add(suggestion.url);
          if (queue.recentUrls.size > 20) {
            queue.recentUrls.delete(queue.recentUrls.values().next().value!);
          }
          if (queue.autoplayCount >= queue.autoplayLimit) {
            queue.autoplay = false;
            console.log('Autoplay limit reached — disabling autoplay');
          }
          // Fall through — tracks is no longer empty so playback continues.
        }
      } catch (err) {
        console.error('Autoplay search failed:', err);
      }
    }

    if (queue.tracks.length === 0) {
      queue.playing = false;
      scheduleLeave(guildId);
      return;
    }
  }

  // Clear any pending idle leave timer since we're about to play.
  if (queue.idleTimer) {
    clearTimeout(queue.idleTimer);
    delete queue.idleTimer;
  }

  const track = queue.tracks[0]!;

  const filterResult = isTrackBlocked(track.title, track.channelName);
  if (filterResult.blocked) {
    console.log(`Skipping "${track.title}" — ${filterResult.reason}`);
    queue.tracks.shift();
    queue.textChannel?.send(`Skipped **${track.title}** — ${filterResult.reason}`).catch(console.error);
    return playNext(guildId);
  }

  try {
    const proc = youtubedl.exec(track.url, {
      format: 'bestaudio',
      output: '-',
      quiet: true,
      noUpdate: true,
      // Node.js is already running — use it as the JS runtime so yt-dlp can
      // decrypt YouTube signatures (avoids 403s on newer YouTube formats).
      jsRuntimes: 'node',
    } as any);

    // tinyspawn (used internally by youtube-dl-exec) rejects the process
    // promise when yt-dlp exits with a non-zero code. A "Broken pipe" exit
    // (code 1) is expected whenever we stop/skip mid-stream, so we absorb it
    // here to prevent an unhandled rejection from crashing the process.
    (proc as any).catch?.((err: any) => {
      const stderr: string = err?.stderr ?? '';
      if (stderr.includes('Broken pipe') || stderr.includes('broken pipe')) return;

      // YouTube sometimes returns 403 transiently (rate-limit or PO-token issue).
      // Re-queue the track for another attempt instead of skipping it entirely.
      // After 2 retries we give up to avoid an infinite loop.
      if (stderr.includes('HTTP Error 403')) {
        const tries = (retryCount.get(track.url) ?? 0) + 1;
        if (tries <= 2) {
          retryCount.set(track.url, tries);
          const q = queues.get(guildId);
          if (q) {
            // Insert after the currently-playing track (position 1), or at
            // position 0 if the queue is now empty so playback restarts.
            const insertAt = Math.min(1, q.tracks.length);
            q.tracks.splice(insertAt, 0, track);
            q.textChannel?.send({
              content: `⚠️ **${track.title}** failed (403), retrying (${tries}/2)…`,
              allowedMentions: { parse: [] },
            }).catch(() => {});
            if (!q.playing && insertAt === 0) {
              if (q.idleTimer) { clearTimeout(q.idleTimer); delete q.idleTimer; }
              playNext(guildId).catch(console.error);
            }
          }
          return;
        }
        retryCount.delete(track.url);
      }

      console.error('yt-dlp error:', stderr || err);
      queue.textChannel?.send({
        content: `Failed to play **${track.title}** — skipping`,
        allowedMentions: { parse: [] },
      }).catch(() => {});
    });

    if (!proc.stdout) {
      throw new Error('youtube-dl produced no stdout');
    }

    if (track.url) {
      queue.recentUrls = queue.recentUrls ?? new Set();
      queue.recentUrls.add(track.url);
      if (queue.recentUrls.size > 20) {
        queue.recentUrls.delete(queue.recentUrls.values().next().value!);
      }
    }
    retryCount.delete(track.url); // Clear on successful stream start
    const resource = createAudioResource(proc.stdout, { inputType: StreamType.Arbitrary });
    queue.playStartTime = Date.now();
    queue.player.play(resource);
    queue.playing = true;
  } catch (err) {
    console.error(`Failed to stream "${track.title}":`, err);
    queue.tracks.shift();
    return playNext(guildId);
  }
}

function scheduleLeave(guildId: string) {
  const queue = queues.get(guildId);
  if (!queue) return;

  if (queue.idleTimer) clearTimeout(queue.idleTimer);

  queue.idleTimer = setTimeout(() => {
    const q = queues.get(guildId);
    if (q && !q.playing) {
      try { q.player.stop(true); } catch {}
      q.connection.destroy();
      queues.delete(guildId);
    }
  }, IDLE_LEAVE_MS);
}
