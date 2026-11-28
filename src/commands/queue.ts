import { queues } from '../music/queue.js';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function queueCommand(interaction: any) {
  const queue = queues.get(interaction.guildId);
  if (!queue || queue.tracks.length === 0) {
    return interaction.reply({ content: 'Queue is empty', allowedMentions: { parse: [] } });
  }

  const MAX = 15;
  const lines: string[] = [];
  for (let i = 0; i < Math.min(queue.tracks.length, MAX); i++) {
    const t = queue.tracks[i]!;
    const dur = t.durationSeconds ? ` [${formatTime(t.durationSeconds)}]` : '';
    const req = t.requester ? ` — by ${t.requester}` : '';
    const prefix = i === 0 ? 'Now playing:' : `${i}.`;
    lines.push(`${prefix} ${t.title}${dur}${req}`);
  }

  let message = lines.join('\n');
  if (queue.tracks.length > MAX) {
    message += `\n...and ${queue.tracks.length - MAX} more`;
  }
  if (queue.loop) message += '\nLoop: on';
  if (queue.loopQueue) message += '\nQueue loop: on';

  if (message.length > 1900) {
    message = message.slice(0, 1897) + '...';
  }

  return interaction.reply({ content: message, allowedMentions: { parse: [] } });
}
