# Songbird Bot

A Discord music bot that plays audio from YouTube, SoundCloud, and Spotify (via YouTube matching).

---

## Prerequisites

- **Node.js 18 or newer** — download at https://nodejs.org  
  Verify: `node --version`

---

## Step 1 — Create a Discord Application

1. Go to https://discord.com/developers/applications and click **New Application**.
2. Give it a name (e.g. `Songbird`) and click **Create**.
3. In the left sidebar, go to **Bot**.
   - Click **Reset Token**, confirm, and **copy the token** — you'll need it in Step 4.
   - Under *Privileged Gateway Intents*, enable **Server Members Intent** and **Voice States**.
4. In the left sidebar, go to **OAuth2 → URL Generator**.
   - Under *Scopes*, check **bot** and **applications.commands**.
   - Under *Bot Permissions*, check: **Connect**, **Speak**, **Use Voice Activity**.
   - Copy the generated URL at the bottom, open it in your browser, and **invite the bot** to your server.
5. Back on the **General Information** page, copy the **Application ID** — this is your `CLIENT_ID`.

---

## Step 2 — Install Dependencies

```bash
npm install
```

This also downloads the yt-dlp binary automatically.

---

## Step 3 — Create the `.env` File

Copy the template:

```bash
cp .env.example .env
```

Open `.env` and fill in your values:

```
DISCORD_TOKEN=paste_your_bot_token_here
CLIENT_ID=paste_your_application_id_here
```

---

## Step 4 — Run the Bot

```bash
npm start
```

The bot will log in and register all slash commands automatically for every server it's in.  
You'll see `Logged in as Songbird#1234` when it's ready.

---

## Optional: Spotify Support

Without this, pasting a Spotify link returns an error. With it, the bot looks up each track on YouTube and plays it from there.

1. Go to https://developer.spotify.com/dashboard and **Create app**.
2. Fill in any name/description — the Redirect URI field can be left blank (not needed).
3. After creating, open the app → **Settings** → copy **Client ID** and **Client Secret**.
4. Add to your `.env`:
   ```
   SPOTIFY_CLIENT_ID=your_client_id
   SPOTIFY_CLIENT_SECRET=your_client_secret
   SPOTIFY_MARKET=US
   ```
   Set `SPOTIFY_MARKET` to your country code (`UA`, `US`, `GB`, etc.) for best results.
5. Restart the bot — you'll see `Spotify: enabled` in the console.

> **Note:** Only public playlists and albums work. Private Spotify playlists are not supported.

---

## Optional: Custom Nicknames

The file `src/config/nicknames.ts` maps Discord usernames to display names shown in bot messages.

```typescript
export const nicknameAliases: Record<string, string> = {
  'discord_username': 'Display Name',
  // add more entries here
};
```

Usernames are case-insensitive. Restart the bot after editing.

---

## Keeping yt-dlp Up to Date

YouTube occasionally breaks older yt-dlp versions. If songs stop playing, run:

```bash
npm run update
```

This updates all npm packages and the yt-dlp binary.

---

## Commands

### Playback
| Command | Description |
|---------|-------------|
| `/play <query or URL>` | Play a song or playlist (YouTube, SoundCloud, Spotify) |
| `/playnext <query or URL>` | Queue a track to play right after the current one |
| `/playshuffle <query or URL>` | Add a playlist in shuffled order |
| `/pause` | Pause playback |
| `/continue` | Resume paused playback |
| `/skip` | Skip the current track |
| `/skipto <position>` | Skip directly to a position in the queue |
| `/nowplaying` | Show the current track with progress bar |
| `/loop` | Toggle looping the current track |
| `/loopqueue` | Toggle looping the entire queue |
| `/autoplay` | Toggle autoplay — queues similar songs when queue ends |

### Queue
| Command | Description |
|---------|-------------|
| `/queue` | Show the current queue |
| `/shuffle` | Shuffle the queue |
| `/remove <position>` | Remove a track by queue position |
| `/move <from> <to>` | Move a track to a different position |
| `/clear` | Clear the queue and stop playback |
| `/history` | Show the last 20 played tracks |

### Playlists
| Command | Description |
|---------|-------------|
| `/save <name>` | Save the current queue as a named playlist |
| `/load <name>` | Load a saved playlist into the queue |
| `/playlists` | List all saved playlists |

### Filter
| Command | Description |
|---------|-------------|
| `/filter` | Show the current blocklist and whitelist |
| `/block <name>` | Add a channel or title to the blocklist |
| `/unblock <name>` | Remove an entry from the blocklist |
| `/whitelist <name>` | Add a channel or title to the whitelist |
| `/unwhitelist <name>` | Remove an entry from the whitelist |

### Other
| Command | Description |
|---------|-------------|
| `/leave` | Disconnect the bot from the voice channel |
| `/help` | Show all commands |
