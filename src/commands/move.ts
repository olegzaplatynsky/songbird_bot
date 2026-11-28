import { ChatInputCommandInteraction } from 'discord.js';
import { queues } from '../music/queue.js';
import { getDisplayName } from '../config/nicknames.js';

export function moveCommand(interaction: ChatInputCommandInteraction) {
  const from = interaction.options.getInteger('from', true);
  const to   = interaction.options.getInteger('to', true);
  const queue = queues.get(interaction.guildId!);

  if (!queue || queue.tracks.length === 0) {
    return interaction.reply({ content: 'Queue is empty', allowedMentions: { parse: [] } });
  }

  const len = queue.tracks.length;
  if (from < 1 || from > len || to < 1 || to > len) {
    return interaction.reply({
      content: `Positions must be between 1 and ${len}`,
      allowedMentions: { parse: [] },
    });
  }

  if (from === to) {
    return interaction.reply({ content: 'From and to positions are the same', allowedMentions: { parse: [] } });
  }

  const [track] = queue.tracks.splice(from - 1, 1);
  queue.tracks.splice(to - 1, 0, track!);

  return interaction.reply({
    content: `**${getDisplayName(interaction)}** moved **${track!.title}** from position **${from}** to **${to}**`,
    allowedMentions: { parse: [] },
  });
}
