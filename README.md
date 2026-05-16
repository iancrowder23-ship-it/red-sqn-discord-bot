# RedSQN Discord Bot

A Discord bot with two slash commands:

- **`/bulkrole`** — Bulk add or remove roles from members (multi-step guided UI)
- **`/rolemembers`** — Show an ephemeral list of all members with a specific role

---

## Setup

### 1. Install dependencies

```powershell
cd discordBot
npm install
```

### 2. Create a Discord Application & Bot

1. Go to https://discord.com/developers/applications and click **New Application**
2. Go to **Bot** → click **Add Bot**
3. Under **Privileged Gateway Intents**, enable **Server Members Intent** ✅ *(required for fetching member lists)*
4. Copy your **Bot Token**

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in your values:

```
BOT_TOKEN=      # Bot token from Step 2
CLIENT_ID=      # Application ID (found on the General Information page)
GUILD_ID=       # Right-click your server in Discord → Copy Server ID
```

> [!IMPORTANT]
> Enable **Developer Mode** in Discord (Settings → Advanced → Developer Mode) to be able to right-click and copy IDs.

### 4. Invite the bot to your server

In the Discord Developer Portal → **OAuth2 → URL Generator**:

- Scopes: `bot`, `applications.commands`
- Bot Permissions: `Manage Roles` + `View Members`

Open the generated URL in your browser and add the bot to your server.

> [!WARNING]
> The bot's role in the server's role hierarchy **must be above** any role it will add or remove, or those operations will fail.

### 5. Register slash commands

```powershell
npm run deploy
```

This registers the commands to your guild instantly (no propagation delay).

### 6. Start the bot

```powershell
npm start
```

For development with auto-restart on file changes:

```powershell
npm run dev
```

---

## Commands

### `/bulkrole`
**Permission required:** Manage Roles

A multi-step guided UI (all ephemeral — only you see it):

1. **Choose action** — Add or Remove a role
2. **Choose targeting mode:**
   - **By Existing Role** — targets all members who already have a chosen filter role
   - **Select Members** — paginated, searchable member list with checkmarks
3. **Confirm** — the bot applies the changes and shows a summary

### `/rolemembers @Role`
**Permission required:** Manage Roles

Instantly shows an ephemeral (ghost) embed listing every member with the chosen role, paginated 25 per page.

---

## File Structure

```
discordBot/
├── src/
│   ├── commands/
│   │   ├── bulkRole.js        /bulkrole command
│   │   └── roleMembers.js     /rolemembers command
│   ├── handlers/
│   │   ├── commandHandler.js  Auto-loads commands
│   │   └── interactionHandler.js  Routes all interactions
│   ├── utils/
│   │   ├── stateManager.js    Per-user state (auto-expires in 10 min)
│   │   └── roleUtils.js       Member fetch/filter/paginate helpers
│   └── index.js               Entry point
├── deploy-commands.js          Register slash commands
├── .env                        Your credentials (never commit)
└── .env.example                Template
```
