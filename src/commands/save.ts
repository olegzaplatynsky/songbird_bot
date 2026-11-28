import { ChatInputCommandInteraction } from 'discord.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { queues, type Track } from '../music/queue.js';

const _dir = dirname(fileURLToPath(import.meta.url));
const PLAYLISTS_PATH = join(_dir, '../../data/playlists.json');

function loadPlaylists(): Record<string, Track[]> {
  if (!existsSync(PLAYLISTS_PATH)) return {};
  try { return JSON.parse(readFileSync(PLAYLISTS_PATH, 'utf8')); } catch { return {}; }
}

function savePlaylists(data: Record<string, Track[]>): void {
  mkdirSync(dirname(PLAYLISTS_PATH), { recursive: true });
  writeFileSync(PLAYLISTS_PATH, JSON.stringify(data, null, 2));
}

export function saveCommand(interaction: ChatInputCommandInteraction) {
  const name = interaction.options.getString('name', true).trim();
  const queue = queues.get(interaction.guildId!);

  if (!queue || queue.tracks.length === 0) {
    return interaction.reply({ content: 'Queue is empty — nothing to save', allowedMentions: { parse: [] } });
  }

  const playlists = loadPlaylists();
  playlists[name] = queue.tracks.map(t => ({
    title: t.title, url: t.url,
    ...(t.channelName    ? { channelName:    t.channelName    } : {}),
    ...(t.durationSeconds ? { durationSeconds: t.durationSeconds } : {}),
  }));
  savePlaylists(playlists);

  return interaction.reply({
    content: `Saved **${queue.tracks.length}** tracks to playlist **${name}**`,
    allowedMentions: { parse: [] },
  });
}
