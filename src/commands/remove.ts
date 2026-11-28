import { ChatInputCommandInteraction } from 'discord.js';
import { AudioPlayerStatus } from '@discordjs/voice';
import { queues } from '../music/queue.js';
import { getDisplayName } from '../config/nicknames.js';

export function removeCommand(interaction: ChatInputCommandInteraction) {
  const position = interaction.options.getInteger('position', true);
  const queue = queues.get(interaction.guildId!);

  if (!queue || queue.tracks.length === 0) {
    return interaction.reply({ content: 'Queue is empty', allowedMentions: { parse: [] } });
  }

  if (position < 1 || position > queue.tracks.length) {
    return interaction.reply({
      content: `Position must be between 1 and ${queue.tracks.length}`,
      allowedMentions: { parse: [] },
    });
  }

  const [removed] = queue.tracks.splice(position - 1, 1);

  // If the currently playing track (position 1) was removed, stop and let it advance
  if (position === 1 && queue.player.state.status !== AudioPlayerStatus.Idle) {
    queue.skipHandled = true;
    queue.player.stop();
  }

  return interaction.reply({
    content: `**${getDisplayName(interaction)}** removed **${removed!.title}** from the queue`,
    allowedMentions: { parse: [] },
  });
}
