const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits,
} = require('discord.js');

const PER_PAGE = 25;
const COLOR = 0x5865f2;

// ─── Build a paginated embed of role members ──────────────────────────────────

function buildEmbed(role, members, page) {
  const totalPages = Math.max(1, Math.ceil(members.length / PER_PAGE));
  const clamped = Math.max(0, Math.min(page, totalPages - 1));
  const slice = members.slice(clamped * PER_PAGE, (clamped + 1) * PER_PAGE);

  const lines = slice.map((m, i) => `\`${clamped * PER_PAGE + i + 1}.\` **${m.displayName}** — @${m.username}`);

  const embed = new EmbedBuilder()
    .setTitle(`👥 Members with @${role.name}`)
    .setDescription(lines.length > 0 ? lines.join('\n') : '*No members have this role.*')
    .setColor(role.color || COLOR)
    .addFields({ name: 'Total Members', value: `${members.length}`, inline: true })
    .setFooter({ text: `Page ${clamped + 1} of ${totalPages} • Only visible to you` })
    .setTimestamp();

  const rows = [];

  if (totalPages > 1) {
    rows.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`rm:prev:${clamped}:${role.id}`)
          .setLabel('← Prev')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(clamped === 0),
        new ButtonBuilder()
          .setCustomId(`rm:next:${clamped}:${role.id}`)
          .setLabel('Next →')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(clamped >= totalPages - 1),
      ),
    );
  }

  return { embeds: [embed], components: rows, page: clamped };
}

// ─── Interaction Router ───────────────────────────────────────────────────────

async function handleInteraction(interaction) {
  // customId format: rm:prev:<page>:<roleId>  OR  rm:next:<page>:<roleId>
  const parts = interaction.customId.split(':');
  const direction = parts[1]; // 'prev' | 'next'
  const currentPage = parseInt(parts[2], 10);
  const roleId = parts[3];

  await interaction.deferUpdate();

  const role = await interaction.guild.roles.fetch(roleId);
  if (!role) {
    return interaction.editReply({ content: 'Role no longer exists.', embeds: [], components: [] });
  }

  await interaction.guild.members.fetch();
  const members = interaction.guild.members.cache
    .filter(m => !m.user.bot && m.roles.cache.has(roleId))
    .map(m => ({ displayName: m.displayName, username: m.user.username }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const newPage = direction === 'prev' ? currentPage - 1 : currentPage + 1;
  const { embeds, components } = buildEmbed(role, members, newPage);
  return interaction.editReply({ embeds, components });
}

// ─── Execute ──────────────────────────────────────────────────────────────────

async function execute(interaction) {
  const role = interaction.options.getRole('role');

  await interaction.deferReply({ ephemeral: true });
  await interaction.guild.members.fetch();

  const members = interaction.guild.members.cache
    .filter(m => !m.user.bot && m.roles.cache.has(role.id))
    .map(m => ({ displayName: m.displayName, username: m.user.username }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const { embeds, components } = buildEmbed(role, members, 0);
  return interaction.editReply({ embeds, components });
}

// ─── Export ───────────────────────────────────────────────────────────────────

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rolemembers')
    .setDescription('Show all members with a specific role (only visible to you)')
    .addRoleOption(opt =>
      opt.setName('role').setDescription('The role to look up').setRequired(true),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  execute,
  handleInteraction,
  prefix: 'rm',
};
