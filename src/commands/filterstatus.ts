import { ChatInputCommandInteraction } from 'discord.js';
import { BLOCKED_NAMES, WHITELISTED_NAMES } from '../config/filter.js';

export function filterStatusCommand(interaction: ChatInputCommandInteraction) {
  const blocked     = BLOCKED_NAMES.length     > 0 ? BLOCKED_NAMES.map(n => `- ${n}`).join('\n')     : 'None';
  const whitelisted = WHITELISTED_NAMES.length  > 0 ? WHITELISTED_NAMES.map(n => `- ${n}`).join('\n') : 'None';

  let content = `**Filter status**\n\n**Blocklist:**\n${blocked}\n\n**Whitelist:**\n${whitelisted}`;
  if (content.length > 1900) content = content.slice(0, 1897) + '...';

  return interaction.reply({ content, allowedMentions: { parse: [] } });
}
