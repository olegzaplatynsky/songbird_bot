import { AudioPlayerStatus } from '@discordjs/voice';
import { queues } from '../music/queue.js';
import { getDisplayName } from '../config/nicknames.js';

export function skipCommand(interaction: any) {
  const queue = queues.get(interaction.guildId);
  if (!queue || queue.tracks.length === 0) {
    return interaction.reply({ content: 'Nothing to skip', allowedMentions: { parse: [] } });
  }

  queue.tracks.shift();
  if (queue.player.state.status !== AudioPlayerStatus.Idle) {
    queue.skipHandled = true;
    queue.player.stop();
  }

  interaction.reply({ content: `**${getDisplayName(interaction)}** skipped the track`, allowedMentions: { parse: [] } });
}
