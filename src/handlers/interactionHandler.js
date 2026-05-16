const bulkRole = require('../commands/bulkRole');
const roleMembers = require('../commands/roleMembers');

// Map each command prefix to its handler module
const prefixHandlers = {
  [bulkRole.prefix]: bulkRole,
  [roleMembers.prefix]: roleMembers,
};

async function handleInteraction(client, interaction) {
  try {
    // ── Slash commands ──────────────────────────────────────────────────────
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      await command.execute(interaction);
      return;
    }

    // ── Component & modal interactions ──────────────────────────────────────
    // All component custom IDs follow the pattern  prefix:subId[:extra...]
    const customId = interaction.customId;
    if (!customId) return;

    const prefix = customId.split(':')[0];
    const handler = prefixHandlers[prefix];
    if (handler?.handleInteraction) {
      await handler.handleInteraction(interaction);
    }
  } catch (err) {
    console.error('Interaction error:', err);

    const errMsg = { content: '⚠️ Something went wrong. Please try again.', ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(errMsg).catch(() => {});
    } else {
      await interaction.reply(errMsg).catch(() => {});
    }
  }
}

module.exports = { handleInteraction };
