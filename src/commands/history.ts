import { ChatInputCommandInteraction } from 'discord.js';
import { queues } from '../music/queue.js';

export function historyCommand(interaction: ChatInputCommandInteraction) {
  const queue = queues.get(interaction.guildId!);
  if (!queue || queue.history.length === 0) {
    return interaction.reply({ content: 'No history yet', allowedMentions: { parse: [] } });
  }

  const lines = queue.history
    .slice()
    .reverse()
    .slice(0, 20)
    .map((t, i) => `${i + 1}. **[${t.title}](${t.url})**${t.requester ? ` — ${t.requester}` : ''}`);

  let content = '**Recently played:**\n' + lines.join('\n');
  if (content.length > 1900) content = content.slice(0, 1897) + '...';

  return interaction.reply({ content, allowedMentions: { parse: [] } });
}
