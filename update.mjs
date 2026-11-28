import { execSync, execFileSync } from 'child_process';
import { join } from 'path';

process.env.YOUTUBE_DL_SKIP_PYTHON_CHECK = '1';

console.log('Updating npm packages...');
execSync('npm update', { stdio: 'inherit', env: process.env });

console.log('Updating yt-dlp...');
const bin = join('node_modules', 'youtube-dl-exec', 'bin',
  process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
execFileSync(bin, ['-U'], { stdio: 'inherit' });
