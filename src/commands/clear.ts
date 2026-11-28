import { AudioPlayerStatus } from '@discordjs/voice';
import { queues } from '../music/queue.js';
import { getDisplayName } from '../config/nicknames.js';

export function clearCommand(interaction: any) {
  const queue = queues.get(interaction.guildId);
  if (!queue) return interaction.reply({ content: 'Queue empty', allowedMentions: { parse: [] } });

  queue.tracks = [];
  queue.loop = false;
  if (queue.player.state.status !== AudioPlayerStatus.Idle) {
    queue.skipHandled = true;
    queue.player.stop();
  }

  interaction.reply({ content: `**${getDisplayName(interaction)}** cleared the queue`, allowedMentions: { parse: [] } });
}
