import { AudioPlayer, VoiceConnection } from '@discordjs/voice';

export type Track = {
  title: string;
  url: string;
  channelName?: string;
  durationSeconds?: number;
  requester?: string;
};

export type GuildQueue = {
  connection: VoiceConnection;
  player: AudioPlayer;
  tracks: Track[];
  playing: boolean;
  loop: boolean;
  // Set to true when the current track has already been removed so the Idle
  // handler knows not to shift() again (avoids double-shift on skip / clear).
  skipHandled: boolean;
  autoplay: boolean;
  autoplayLimit: number;
  autoplayCount: number;
  lastTrack?: Track;
  idleTimer?: NodeJS.Timeout;
  aloneTimer?: NodeJS.Timeout;
  // Text channel to send filter/skip notifications to.
  textChannel?: { send: (content: string | { content: string; allowedMentions?: any }) => Promise<unknown> };
  recentUrls?: Set<string>;
  loopQueue: boolean;
  history: Track[];
  playStartTime?: number;
};

export const queues = new Map<string, GuildQueue>();

export function destroyQueue(guildId: string): void {
  const queue = queues.get(guildId);
  if (!queue) return;
  if (queue.idleTimer) clearTimeout(queue.idleTimer);
  if (queue.aloneTimer) clearTimeout(queue.aloneTimer);
  try { queue.player.stop(true); } catch {}
  try { queue.connection.destroy(); } catch {}
  queues.delete(guildId);
}
