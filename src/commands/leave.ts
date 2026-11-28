import { queues, destroyQueue } from '../music/queue.js';
import { getDisplayName } from '../config/nicknames.js';

export function leaveCommand(interaction: any) {
  const queue = queues.get(interaction.guildId);
  if (!queue) return interaction.reply({ content: 'Not in a channel', allowedMentions: { parse: [] } });

  destroyQueue(interaction.guildId);
  interaction.reply({ content: `**${getDisplayName(interaction)}** kicked me out`, allowedMentions: { parse: [] } });
}
