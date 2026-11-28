import { ChatInputCommandInteraction, escapeMarkdown } from 'discord.js';
import { joinVoiceChannel } from '@discordjs/voice';
import { queues } from '../music/queue.js';
import { createPlayer, playNext } from '../music/player.js';
import { getDisplayName } from '../config/nicknames.js';
import { filterTracks } from '../config/filter.js';
import { resolveTracks } from './_resolve.js';

export async function playShuffleCommand(interaction: ChatInputCommandInteraction) {
  const query = interaction.options.getString('query', true);
  const name = getDisplayName(interaction);
  const member = interaction.member as any;

  const voiceChannel = member?.voice?.channel;
  if (!voiceChannel) {
    return interaction.reply({ content: 'Join a voice channel first', allowedMentions: { parse: [] } });
  }

  await interaction.deferReply();

  // Resolve before joining voice so a failed lookup never leaves an empty connection behind.
  const result = await resolveTracks(query);
  if (!result.ok) {
    return interaction.editReply({ content: result.error, allowedMentions: { parse: [] } });
  }

  if (result.tracks.length === 0) {
    return interaction.editReply({ content: 'No results found', allowedMentions: { parse: [] } });
  }

  const { allowed, blockedCount } = filterTracks(result.tracks);

  if (allowed.length === 0) {
    return interaction.editReply({
      content: result.tracks.length === 1
        ? `**${escapeMarkdown(result.tracks[0]!.title)}** was blocked by the filter`
        : `All ${result.tracks.length} tracks were blocked by the filter`,
      allowedMentions: { parse: [] },
    });
  }

  let queue = queues.get(interaction.guildId!);

  if (queue && member?.voice?.channel?.id !== queue.connection.joinConfig.channelId) {
    return interaction.editReply({ content: 'You must be in the same voice channel as the bot', allowedMentions: { parse: [] } });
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
  // Shuffle only the newly resolved (and allowed) tracks (Fisher-Yates).
  for (let i = allowed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allowed[i], allowed[j]] = [allowed[j]!, allowed[i]!];
  }

  const tracksWithRequester = allowed.map(t => ({ ...t, requester: name }));
  queue.tracks.push(...tracksWithRequester);

  if (!queue.playing) {
    playNext(interaction.guildId!).catch(console.error);
  }

  const blockedSuffix = blockedCount > 0 ? ` *(${blockedCount} blocked)*` : '';

  await interaction.editReply({
    content: allowed.length === 1
      ? `**${name}** added **[${escapeMarkdown(allowed[0]!.title)}](${result.sourceUrl})** to the queue${blockedSuffix}`
      : `**${name}** added **[${allowed.length} tracks](${query})** (shuffled) to the queue${blockedSuffix}`,
    allowedMentions: { parse: [] },
  });
}
