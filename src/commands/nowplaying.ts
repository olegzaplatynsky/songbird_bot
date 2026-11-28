import { ChatInputCommandInteraction } from 'discord.js';
import { queues } from '../music/queue.js';

export function nowPlayingCommand(interaction: ChatInputCommandInteraction) {
  const queue = queues.get(interaction.guildId!);
  if (!queue || !queue.playing || queue.tracks.length === 0) {
    return interaction.reply({ content: 'Nothing is playing right now', allowedMentions: { parse: [] } });
  }
  const track = queue.tracks[0]!;
  const duration = track.durationSeconds
    ? ` (${Math.floor(track.durationSeconds / 60)}:${String(track.durationSeconds % 60).padStart(2, '0')})`
    : '';
  const requester = track.requester ? ` — requested by **${track.requester}**` : '';
  return interaction.reply({
    content: `Now playing: **[${track.title}](${track.url})**${duration}${requester}`,
    allowedMentions: { parse: [] },
  });
}
