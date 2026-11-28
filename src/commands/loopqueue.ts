import { ChatInputCommandInteraction } from 'discord.js';
import { queues } from '../music/queue.js';
import { getDisplayName } from '../config/nicknames.js';

export function loopQueueCommand(interaction: ChatInputCommandInteraction) {
  const queue = queues.get(interaction.guildId!);
  if (!queue) {
    return interaction.reply({ content: 'Nothing is playing', allowedMentions: { parse: [] } });
  }

  queue.loopQueue = !queue.loopQueue;
  const state = queue.loopQueue ? 'enabled' : 'disabled';
  return interaction.reply({
    content: `**${getDisplayName(interaction)}** ${state} queue loop`,
    allowedMentions: { parse: [] },
  });
}
