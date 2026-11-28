import { ChatInputCommandInteraction } from 'discord.js';
import { BLOCKED_NAMES, saveFilter } from '../config/filter.js';

export function blockCommand(interaction: ChatInputCommandInteraction) {
  const name = interaction.options.getString('name', true).trim();
  if (BLOCKED_NAMES.some(n => n.toLowerCase() === name.toLowerCase())) {
    return interaction.reply({ content: `**${name}** is already on the blocklist`, allowedMentions: { parse: [] } });
  }
  BLOCKED_NAMES.push(name);
  saveFilter();
  return interaction.reply({ content: `**${name}** added to blocklist`, allowedMentions: { parse: [] } });
}

export function unblockCommand(interaction: ChatInputCommandInteraction) {
  const name = interaction.options.getString('name', true).trim();
  const idx = BLOCKED_NAMES.findIndex(n => n.toLowerCase() === name.toLowerCase());
  if (idx === -1) {
    return interaction.reply({ content: `**${name}** is not on the blocklist`, allowedMentions: { parse: [] } });
  }
  BLOCKED_NAMES.splice(idx, 1);
  saveFilter();
  return interaction.reply({ content: `**${name}** removed from blocklist`, allowedMentions: { parse: [] } });
}
