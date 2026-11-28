import { ChatInputCommandInteraction } from 'discord.js';
import { WHITELISTED_NAMES, saveFilter } from '../config/filter.js';

export function whitelistCommand(interaction: ChatInputCommandInteraction) {
  const name = interaction.options.getString('name', true).trim();
  if (WHITELISTED_NAMES.some(n => n.toLowerCase() === name.toLowerCase())) {
    return interaction.reply({ content: `**${name}** is already on the whitelist`, allowedMentions: { parse: [] } });
  }
  WHITELISTED_NAMES.push(name);
  saveFilter();
  return interaction.reply({ content: `**${name}** added to whitelist`, allowedMentions: { parse: [] } });
}

export function unwhitelistCommand(interaction: ChatInputCommandInteraction) {
  const name = interaction.options.getString('name', true).trim();
  const idx = WHITELISTED_NAMES.findIndex(n => n.toLowerCase() === name.toLowerCase());
  if (idx === -1) {
    return interaction.reply({ content: `**${name}** is not on the whitelist`, allowedMentions: { parse: [] } });
  }
  WHITELISTED_NAMES.splice(idx, 1);
  saveFilter();
  return interaction.reply({ content: `**${name}** removed from whitelist`, allowedMentions: { parse: [] } });
}
