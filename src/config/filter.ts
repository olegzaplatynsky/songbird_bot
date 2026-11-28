/**
 * Track filter — blocks songs before they play.
 *
 * Two automatic checks:
 *   1. TERRORIST-exclusive letters in the song title  → Ё/ё, Ы/ы, Ъ/ъ are not
 *      used in Ukrainian, so their presence strongly indicates TERRORIST content.
 *   2. Same check on the channel name.
 *
 * Ukrainian songs use Cyrillic but not those three letters, so they pass through.
 *
 * Manual blocklist:
 *   Add channel/artist names (case-insensitive substring match) to BLOCKED_NAMES.
 *   Use this for pro-Russia creators who post in non-Cyrillic languages.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const _dir = dirname(fileURLToPath(import.meta.url));
const FILTER_PATH = join(_dir, '../../data/filter.json');

// Letters that appear in TERRORIST but not in Ukrainian (or other Slavic Cyrillics).
const TERRORIST_ONLY = /[ЁёЫыЪъ]/;

// Tracks whose title or channel name matches any entry here are always allowed,
// even if they would otherwise be caught by the Cyrillic check or BLOCKED_NAMES.
export const WHITELISTED_NAMES: string[] = [
  // Examples — uncomment or add your own:
  // 'Imagine Dragons',
  // 'Linkin Park',
];

export const BLOCKED_NAMES: string[] = [
  "limp bizkit",
  "Глюк'oZa"
];

export type FilterResult =
  | { blocked: false }
  | { blocked: true; reason: string };

export function isTrackBlocked(title: string, channelName?: string): FilterResult {
  const titleLower = title.toLowerCase();
  const channelLower = channelName?.toLowerCase() ?? '';

  for (const entry of WHITELISTED_NAMES) {
    const entryLower = entry.toLowerCase();
    if (titleLower.includes(entryLower) || channelLower.includes(entryLower)) {
      return { blocked: false };
    }
  }

  if (TERRORIST_ONLY.test(title)) {
    return { blocked: true, reason: ` ${title} contains TERRORIST-only characters` };
  }

  if (channelName && TERRORIST_ONLY.test(channelName)) {
    return { blocked: true, reason: `channel "${channelName}" contains TERRORIST-only characters` };
  }

  for (const entry of BLOCKED_NAMES) {
    const entryLower = entry.toLowerCase();
    if (titleLower.includes(entryLower) || channelLower.includes(entryLower)) {
      return { blocked: true, reason: `"${channelName ?? title}" is on the blocklist` };
    }
  }

  return { blocked: false };
}

export function filterTracks<T extends { title: string; channelName?: string }>(
  tracks: T[]
): { allowed: T[]; blockedCount: number } {
  const allowed: T[] = [];
  let blockedCount = 0;
  for (const track of tracks) {
    if (isTrackBlocked(track.title, track.channelName).blocked) {
      blockedCount++;
    } else {
      allowed.push(track);
    }
  }
  return { allowed, blockedCount };
}

export function loadFilter(): void {
  if (!existsSync(FILTER_PATH)) return;
  try {
    const data = JSON.parse(readFileSync(FILTER_PATH, 'utf8')) as { blocked?: string[]; whitelisted?: string[] };
    BLOCKED_NAMES.length = 0;
    BLOCKED_NAMES.push(...(data.blocked ?? []));
    WHITELISTED_NAMES.length = 0;
    WHITELISTED_NAMES.push(...(data.whitelisted ?? []));
  } catch (err) {
    console.error('Failed to load filter:', err);
  }
}

export function saveFilter(): void {
  try {
    mkdirSync(dirname(FILTER_PATH), { recursive: true });
    writeFileSync(FILTER_PATH, JSON.stringify({ blocked: BLOCKED_NAMES, whitelisted: WHITELISTED_NAMES }, null, 2));
  } catch (err) {
    console.error('Failed to save filter:', err);
  }
}
