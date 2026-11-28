import 'dotenv/config';
import { startBot } from './bot.js';

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});

startBot().catch(err => {
  console.error('Bot crashed on startup:', err);
  process.exit(1);
});
