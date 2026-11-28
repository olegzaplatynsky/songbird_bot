import { ChatInputCommandInteraction } from 'discord.js';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const _dir = dirname(fileURLToPath(import.meta.url));
const PLAYLISTS_PATH = join(_dir, '../../data/playlists.json');

export function playlistsCommand(interaction: ChatInputCommandInteraction) {
  if (!existsSync(PLAYLISTS_PATH)) {
    return interaction.reply({ content: 'No playlists saved yet', allowedMentions: { parse: [] } });
  }

  let playlists: Record<string, any[]>;
  try {
    playlists = JSON.parse(readFileSync(PLAYLISTS_PATH, 'utf8'));
  } catch {
    return interaction.reply({ content: 'Failed to read playlists', allowedMentions: { parse: [] } });
  }

  const names = Object.keys(playlists);
  if (names.length === 0) {
    return interaction.reply({ content: 'No playlists saved yet', allowedMentions: { parse: [] } });
  }

  const lines = names.map(n => `- **${n}** (${playlists[n]!.length} tracks)`);
  let content = '**Saved playlists:**\n' + lines.join('\n');
  if (content.length > 1900) content = content.slice(0, 1897) + '...';

  return interaction.reply({ content, allowedMentions: { parse: [] } });
}
