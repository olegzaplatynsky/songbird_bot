import { ChatInputCommandInteraction } from 'discord.js';
import { AudioPlayerStatus } from '@discordjs/voice';
import { queues } from '../music/queue.js';
import { getDisplayName } from '../config/nicknames.js';

export function skipToCommand(interaction: ChatInputCommandInteraction) {
  const position = interaction.options.getInteger('position', true);
  const queue = queues.get(interaction.guildId!);

  if (!queue || queue.tracks.length === 0) {
    return interaction.reply({ content: 'Queue is empty', allowedMentions: { parse: [] } });
  }

  if (position < 2 || position > queue.tracks.length) {
    return interaction.reply({
      content: `Position must be between 2 and ${queue.tracks.length}`,
      allowedMentions: { parse: [] },
    });
  }

  // Remove all tracks before the target position
  queue.tracks.splice(0, position - 1);

  if (queue.player.state.status !== AudioPlayerStatus.Idle) {
    queue.skipHandled = true;
    queue.player.stop();
  }

  return interaction.reply({
    content: `**${getDisplayName(interaction)}** skipped to position **${position}**`,
    allowedMentions: { parse: [] },
  });
}
