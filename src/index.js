const { Client, GatewayIntentBits, Collection } = require('discord.js');
const { loadCommands } = require('./handlers/commandHandler');
const { handleInteraction } = require('./handlers/interactionHandler');
require('dotenv').config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers, // requires privileged intent in dev portal
  ],
});

client.commands = new Collection();

async function main() {
  await loadCommands(client);

  client.once('ready', () => {
    console.log(`\n✅ Logged in as ${client.user.tag}`);
    console.log(`   Serving ${client.guilds.cache.size} guild(s)\n`);
  });

  client.on('interactionCreate', interaction => handleInteraction(client, interaction));

  await client.login(process.env.BOT_TOKEN);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
