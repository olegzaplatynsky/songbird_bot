import { queues } from '../music/queue.js';
import { getDisplayName } from '../config/nicknames.js';

export function pauseCommand(interaction: any) {
  const queue = queues.get(interaction.guildId);
  if (!queue) return interaction.reply({ content: 'Nothing playing', allowedMentions: { parse: [] } });

  const paused = queue.player.pause();
  interaction.reply({
    content: paused
      ? `**${getDisplayName(interaction)}** paused the music`
      : 'Nothing is playing right now',
    allowedMentions: { parse: [] },
  });
}
