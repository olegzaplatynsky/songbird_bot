import { Client, GatewayIntentBits, REST, Routes } from 'discord.js';
import type { Interaction } from 'discord.js';
import play from 'play-dl';
import { playCommand } from './commands/play.js';
import { pauseCommand } from './commands/pause.js';
import { skipCommand } from './commands/skip.js';
import { clearCommand } from './commands/clear.js';
import { leaveCommand } from './commands/leave.js';
import { loopCommand } from './commands/loop.js';
import { queueCommand } from './commands/queue.js';
import { shuffleCommand } from './commands/shuffle.js';
import { continueCommand } from './commands/continue.js';
import { playNextCommand } from './commands/playnext.js';
import { playShuffleCommand } from './commands/playshuffle.js';
import { helpCommand } from './commands/help.js';
import { autoplayCommand } from './commands/autoplay.js';
import { nowPlayingCommand } from './commands/nowplaying.js';
import { skipToCommand } from './commands/skipto.js';
import { removeCommand } from './commands/remove.js';
import { moveCommand } from './commands/move.js';
import { loopQueueCommand } from './commands/loopqueue.js';
import { historyCommand } from './commands/history.js';
import { saveCommand } from './commands/save.js';
import { loadCommand } from './commands/load.js';
import { playlistsCommand } from './commands/playlists.js';
import { blockCommand, unblockCommand } from './commands/block.js';
import { whitelistCommand, unwhitelistCommand } from './commands/whitelist.js';
import { filterStatusCommand } from './commands/filterstatus.js';
import { loadFilter } from './config/filter.js';
import { queues } from './music/queue.js';

// Autocomplete is enabled for these commands (the ones that accept a query).
const QUERY_OPTION = { name: 'query', type: 3, required: true, autocomplete: true, description: 'Search query, YouTube URL, or Spotify link' };

const commands = [
  { name: 'play',        description: 'Play music',                                    options: [QUERY_OPTION] },
  { name: 'playnext',    description: 'Add a track to play right after the current one', options: [QUERY_OPTION] },
  { name: 'playshuffle', description: 'Add tracks shuffled to the end of the queue',    options: [QUERY_OPTION] },
  { name: 'pause',    description: 'Pause music' },
  { name: 'continue', description: 'Resume paused playback' },
  { name: 'skip',     description: 'Skip current track' },
  { name: 'loop',     description: 'Toggle loop for the current track' },
  { name: 'queue',    description: 'Show the current queue' },
  { name: 'shuffle',  description: 'Shuffle the queue' },
  { name: 'clear',    description: 'Clear the queue and stop playback' },
  { name: 'leave',    description: 'Leave voice channel' },
  { name: 'help',     description: 'Show all available commands' },
  {
    name: 'autoplay',
    description: '(Experimental) Toggle autoplay — queues similar songs when the queue ends',
    options: [{
      name: 'songs',
      type: 4,
      required: false,
      description: 'How many autoplay songs to add (default: 10)',
      min_value: 1,
      max_value: 100,
    }],
  },
  { name: 'nowplaying',   description: 'Show the currently playing track' },
  { name: 'skipto',       description: 'Skip to a position in the queue', options: [{ name: 'position', type: 4, required: true, description: 'Queue position to skip to', min_value: 2 }] },
  { name: 'remove',       description: 'Remove a track from the queue by position', options: [{ name: 'position', type: 4, required: true, description: 'Position to remove', min_value: 1 }] },
  { name: 'move',         description: 'Move a track to a different queue position', options: [
    { name: 'from', type: 4, required: true, description: 'Current position', min_value: 1 },
    { name: 'to',   type: 4, required: true, description: 'New position',     min_value: 1 },
  ]},
  { name: 'loopqueue',    description: 'Toggle queue loop (repeats the entire queue)' },
  { name: 'history',      description: 'Show recently played tracks' },
  { name: 'save',         description: 'Save the current queue as a playlist', options: [{ name: 'name', type: 3, required: true, description: 'Playlist name' }] },
  { name: 'load',         description: 'Load a saved playlist into the queue', options: [{ name: 'name', type: 3, required: true, description: 'Playlist name' }] },
  { name: 'playlists',    description: 'List all saved playlists' },
  { name: 'block',        description: 'Add a name to the content filter blocklist', options: [{ name: 'name', type: 3, required: true, description: 'Channel or title name to block' }] },
  { name: 'unblock',      description: 'Remove a name from the content filter blocklist', options: [{ name: 'name', type: 3, required: true, description: 'Name to unblock' }] },
  { name: 'whitelist',    description: 'Add a name to the content filter whitelist', options: [{ name: 'name', type: 3, required: true, description: 'Channel or title name to allow' }] },
  { name: 'unwhitelist',  description: 'Remove a name from the content filter whitelist', options: [{ name: 'name', type: 3, required: true, description: 'Name to unwhitelist' }] },
  { name: 'filter',       description: 'Show the content filter blocklist and whitelist' },
];

export async function startBot() {
  loadFilter();

  if (process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET) {
    console.log('Spotify: enabled');
  } else {
    console.log('Spotify: disabled (set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to enable)');
  }

const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
  });

  client.once('clientReady', async () => {
    console.log(`Logged in as ${client.user?.tag}`);

    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN!);

    for (const guildId of client.guilds.cache.map(g => g.id)) {
      await rest.put(
        Routes.applicationGuildCommands(process.env.CLIENT_ID!, guildId),
        { body: commands },
      );
      console.log(`Commands registered for guild: ${guildId}`);
    }
  });

  client.on('interactionCreate', async (interaction: Interaction) => {
    try {
      // ── Autocomplete ─────────────────────────────────────────────────────────
      if (interaction.isAutocomplete()) {
        const query = interaction.options.getFocused();

        // Don't try to search URLs or very short strings
        if (!query || query.startsWith('http://') || query.startsWith('https://') || query.length < 2) {
          return interaction.respond([]);
        }

        let timeoutId!: NodeJS.Timeout;
        const timeout = new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error('timeout')), 2500);
        });
        try {
          const searchPromise = play.search(query, { limit: 10, source: { youtube: 'video' } });
          searchPromise.catch(() => {}); // Absorb late 429/errors if the timeout races ahead
          const results = await Promise.race([searchPromise, timeout]);
          clearTimeout(timeoutId);
          await interaction.respond(
            results
              .filter(r => r.title && r.url)
              .map(r => ({ name: r.title!.slice(0, 100), value: r.url }))
          );
        } catch {
          clearTimeout(timeoutId);
          await interaction.respond([]).catch(() => {});
        }
        return;
      }

      // ── Slash commands ────────────────────────────────────────────────────────
      if (!interaction.isChatInputCommand()) return;

      switch (interaction.commandName) {
        case 'play':        return playCommand(interaction);
        case 'playnext':    return playNextCommand(interaction);
        case 'playshuffle': return playShuffleCommand(interaction);
        case 'pause':       return pauseCommand(interaction);
        case 'continue':    return continueCommand(interaction);
        case 'skip':        return skipCommand(interaction);
        case 'loop':        return loopCommand(interaction);
        case 'queue':       return queueCommand(interaction);
        case 'shuffle':     return shuffleCommand(interaction);
        case 'clear':       return clearCommand(interaction);
        case 'leave':       return leaveCommand(interaction);
        case 'help':        return helpCommand(interaction);
        case 'autoplay':    return autoplayCommand(interaction);
        case 'nowplaying':   return nowPlayingCommand(interaction);
        case 'skipto':       return skipToCommand(interaction);
        case 'remove':       return removeCommand(interaction);
        case 'move':         return moveCommand(interaction);
        case 'loopqueue':    return loopQueueCommand(interaction);
        case 'history':      return historyCommand(interaction);
        case 'save':         return saveCommand(interaction);
        case 'load':         return loadCommand(interaction);
        case 'playlists':    return playlistsCommand(interaction);
        case 'block':        return blockCommand(interaction);
        case 'unblock':      return unblockCommand(interaction);
        case 'whitelist':    return whitelistCommand(interaction);
        case 'unwhitelist':  return unwhitelistCommand(interaction);
        case 'filter':       return filterStatusCommand(interaction);
      }
    } catch (err) {
      console.error('Unhandled interaction error:', err);
      try {
        const msg = { content: 'Something went wrong', allowedMentions: { parse: [] as [] } };
        if ('isRepliable' in interaction && typeof (interaction as any).isRepliable === 'function' && (interaction as any).isRepliable()) {
          if ((interaction as any).deferred || (interaction as any).replied) {
            await (interaction as any).followUp({ ...msg, ephemeral: true });
          } else {
            await (interaction as any).reply({ ...msg, ephemeral: true });
          }
        }
      } catch {}
    }
  });

  // Leave 2 minutes after everyone leaves the bot's voice channel.
  client.on('voiceStateUpdate', (oldState, newState) => {
    const guildId = oldState.guild.id;
    const queue = queues.get(guildId);
    if (!queue) return;

    const botChannel = oldState.guild.members.me?.voice.channel;
    if (!botChannel) return;

    // Only react to changes that affected the bot's own channel.
    if (oldState.channelId !== botChannel.id && newState.channelId !== botChannel.id) return;

    const humans = botChannel.members.filter(m => !m.user.bot).size;

    if (humans === 0) {
      if (!queue.aloneTimer) {
        queue.aloneTimer = setTimeout(() => {
          const q = queues.get(guildId);
          if (q) {
            if (q.idleTimer) clearTimeout(q.idleTimer);
            try { q.player.stop(true); } catch {}
            q.connection.destroy();
            queues.delete(guildId);
          }
        }, 2 * 60 * 1000);
      }
    } else {
      if (queue.aloneTimer) {
        clearTimeout(queue.aloneTimer);
        delete queue.aloneTimer;
      }
    }
  });

  await client.login(process.env.DISCORD_TOKEN);
}
