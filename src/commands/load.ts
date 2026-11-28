import { ChatInputCommandInteraction } from 'discord.js';
import { joinVoiceChannel } from '@discordjs/voice';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { queues, type Track } from '../music/queue.js';
import { createPlayer, playNext } from '../music/player.js';
import { getDisplayName } from '../config/nicknames.js';
import { filterTracks } from '../config/filter.js';

const _dir = dirname(fileURLToPath(import.meta.url));
const PLAYLISTS_PATH = join(_dir, '../../data/playlists.json');

export function loadCommand(interaction: ChatInputCommandInteraction) {
  const playlistName = interaction.options.getString('name', true).trim();
  const name = getDisplayName(interaction);
  const member = interaction.member as any;

  const voiceChannel = member?.voice?.channel;
  if (!voiceChannel) {
    return interaction.reply({ content: 'Join a voice channel first', allowedMentions: { parse: [] } });
  }

  if (!existsSync(PLAYLISTS_PATH)) {
    return interaction.reply({ content: 'No playlists found', allowedMentions: { parse: [] } });
  }

  let playlists: Record<string, Track[]>;
  try {
    playlists = JSON.parse(readFileSync(PLAYLISTS_PATH, 'utf8'));
  } catch {
    return interaction.reply({ content: 'Failed to read playlists', allowedMentions: { parse: [] } });
  }

  const rawTracks = playlists[playlistName];
  if (!rawTracks || rawTracks.length === 0) {
    return interaction.reply({ content: `Playlist **${playlistName}** not found or empty`, allowedMentions: { parse: [] } });
  }

  const { allowed, blockedCount } = filterTracks(rawTracks);
  if (allowed.length === 0) {
    return interaction.reply({ content: `All tracks in **${playlistName}** were blocked by the filter`, allowedMentions: { parse: [] } });
  }

  let queue = queues.get(interaction.guildId!);

  if (queue && member?.voice?.channel?.id !== queue.connection.joinConfig.channelId) {
    return interaction.reply({ content: 'You must be in the same voice channel as the bot', allowedMentions: { parse: [] } });
  }

  if (!queue) {
    const connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: interaction.guildId!,
      adapterCreator: interaction.guild!.voiceAdapterCreator,
    });
    const player = createPlayer(interaction.guildId!);
    connection.subscribe(player);
    queue = { connection, player, tracks: [], playing: false, loop: false, skipHandled: false, autoplay: false, autoplayLimit: 10, autoplayCount: 0, loopQueue: false, history: [] };
    queues.set(interaction.guildId!, queue);
  }

  queue.textChannel = interaction.channel as any;
  const tracksWithRequester = allowed.map(t => ({ ...t, requester: name }));
  queue.tracks.push(...tracksWithRequester);

  if (!queue.playing) {
    playNext(interaction.guildId!).catch(console.error);
  }

  const blockedSuffix = blockedCount > 0 ? ` *(${blockedCount} blocked)*` : '';
  return interaction.reply({
    content: `**${name}** loaded **${allowed.length} tracks** from playlist **${playlistName}**${blockedSuffix}`,
    allowedMentions: { parse: [] },
  });
}
