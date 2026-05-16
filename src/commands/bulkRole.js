const {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  RoleSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
} = require('discord.js');

const { getState, setState, clearState, freshState } = require('../utils/stateManager');
const { fetchMemberList, filterMembers, paginate, applyRoleChanges } = require('../utils/roleUtils');

const PER_PAGE = 25;
const COLOR = 0x5865f2;

// ─── Message Builders ─────────────────────────────────────────────────────────

function step1() {
  const embed = new EmbedBuilder()
    .setTitle('🎭 Bulk Role Manager')
    .setDescription('**Step 1 of 3** — What would you like to do?')
    .setColor(COLOR)
    .setFooter({ text: 'Only visible to you' });

  const menu = new StringSelectMenuBuilder()
    .setCustomId('br:action')
    .setPlaceholder('Choose an action…')
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel('Add a role to members')
        .setDescription('Grant a role to selected members')
        .setValue('add')
        .setEmoji('➕'),
      new StringSelectMenuOptionBuilder()
        .setLabel('Remove a role from members')
        .setDescription('Revoke a role from selected members')
        .setValue('remove')
        .setEmoji('➖'),
    );

  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)], ephemeral: true };
}

function step2(action) {
  const verb = action === 'add' ? 'adding' : 'removing';
  const prep = action === 'add' ? 'to' : 'from';
  const embed = new EmbedBuilder()
    .setTitle('🎭 Bulk Role Manager')
    .setDescription(`**Step 2 of 3** — How do you want to choose the members you're ${verb} the role ${prep}?`)
    .setColor(COLOR)
    .addFields(
      { name: '🎭 By Existing Role', value: 'Target everyone who already has a specific role', inline: true },
      { name: '👥 Select Members', value: 'Pick members from a searchable paginated list', inline: true },
    )
    .setFooter({ text: 'Only visible to you' });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('br:mode_role').setLabel('By Existing Role').setEmoji('🎭').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('br:mode_members').setLabel('Select Members').setEmoji('👥').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('br:cancel').setLabel('Cancel').setStyle(ButtonStyle.Danger),
  );

  return { embeds: [embed], components: [row] };
}

function step3ByRole(state) {
  const act = state.action === 'add' ? 'Add' : 'Remove';
  const fields = [];
  if (state.filterRoleId) fields.push({ name: '✅ Filter Role', value: `<@&${state.filterRoleId}>`, inline: true });
  if (state.targetRoleId) fields.push({ name: `✅ Role to ${act}`, value: `<@&${state.targetRoleId}>`, inline: true });

  const embed = new EmbedBuilder()
    .setTitle('🎭 Bulk Role Manager')
    .setDescription(
      `**Step 3 of 3** — Configure the role assignment.\n\n` +
      `• **Filter Role** — only members who have this role are targeted\n` +
      `• **Role to ${act}** — this role will be ${state.action === 'add' ? 'granted' : 'revoked'}`,
    )
    .setColor(COLOR)
    .addFields(fields.length ? fields : [{ name: 'Selections', value: 'None yet — use the menus below' }])
    .setFooter({ text: 'Only visible to you' });

  const ready = !!(state.filterRoleId && state.targetRoleId);

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder().setCustomId('br:filter_role').setPlaceholder('Select the FILTER role…'),
      ),
      new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder().setCustomId('br:target_role').setPlaceholder(`Select the role to ${act}…`),
      ),
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('br:back_to_mode').setLabel('← Back').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('br:submit_byrole').setLabel(`✅ Confirm & ${act}`).setStyle(ButtonStyle.Success).setDisabled(!ready),
        new ButtonBuilder().setCustomId('br:cancel').setLabel('Cancel').setStyle(ButtonStyle.Danger),
      ),
    ],
  };
}

function step3Members(state) {
  const { filteredMembers, selectedMemberIds, page, searchQuery, action } = state;
  const { items, page: p, totalPages } = paginate(filteredMembers, page, PER_PAGE);
  const selectedCount = selectedMemberIds.size;

  const embed = new EmbedBuilder()
    .setTitle('🎭 Bulk Role Manager')
    .setDescription(
      `**Step 3 of 3** — Select members to ${action === 'add' ? 'add the role to' : 'remove the role from'}.\n\n` +
      (searchQuery ? `🔍 Filtering by: \`${searchQuery}\`\n` : '') +
      `Page **${p + 1}** / **${totalPages}** • **${filteredMembers.length}** members shown`,
    )
    .setColor(COLOR)
    .addFields(
      { name: '✅ Total Selected', value: `**${selectedCount}** member${selectedCount !== 1 ? 's' : ''}`, inline: true },
      { name: '📄 On This Page', value: `${items.length}`, inline: true },
    )
    .setFooter({ text: 'Selections are saved as you page through' });

  const rows = [];

  if (items.length > 0) {
    const memberMenu = new StringSelectMenuBuilder()
      .setCustomId('br:member_select')
      .setPlaceholder('Select members on this page…')
      .setMinValues(0)
      .setMaxValues(items.length)
      .addOptions(
        items.map(m => ({
          label: m.displayName.substring(0, 100),
          description: `@${m.username}`.substring(0, 100),
          value: m.id,
          default: selectedMemberIds.has(m.id),
        })),
      );
    rows.push(new ActionRowBuilder().addComponents(memberMenu));
  } else {
    embed.addFields({ name: '⚠️ No Members Found', value: 'Try a different search term' });
  }

  rows.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('br:page_prev').setLabel('← Prev').setStyle(ButtonStyle.Secondary).setDisabled(p === 0),
      new ButtonBuilder().setCustomId('br:search_open').setLabel('🔍 Search').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('br:search_clear').setLabel('✖ Clear').setStyle(ButtonStyle.Secondary).setDisabled(!searchQuery),
      new ButtonBuilder().setCustomId('br:page_next').setLabel('Next →').setStyle(ButtonStyle.Secondary).setDisabled(p >= totalPages - 1),
      new ButtonBuilder().setCustomId('br:done_selecting').setLabel(`Done (${selectedCount} selected)`).setStyle(ButtonStyle.Primary).setDisabled(selectedCount === 0),
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('br:back_to_mode').setLabel('← Back').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('br:cancel').setLabel('Cancel').setStyle(ButtonStyle.Danger),
    ),
  );

  // Update the stored page (clamped)
  state.page = p;

  return { embeds: [embed], components: rows };
}

function roleSelectForMembers(state) {
  const act = state.action === 'add' ? 'Add' : 'Remove';
  const embed = new EmbedBuilder()
    .setTitle('🎭 Bulk Role Manager')
    .setDescription(`**Step 3 of 3** — Pick the role to ${act.toLowerCase()} for your **${state.selectedMemberIds.size}** selected members.`)
    .setColor(COLOR)
    .addFields(
      { name: '✅ Members Selected', value: `**${state.selectedMemberIds.size}**`, inline: true },
      state.applyRoleId
        ? { name: `✅ Role to ${act}`, value: `<@&${state.applyRoleId}>`, inline: true }
        : { name: `Role to ${act}`, value: 'Not chosen yet', inline: true },
    )
    .setFooter({ text: 'Only visible to you' });

  const ready = !!state.applyRoleId;

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder().setCustomId('br:apply_role').setPlaceholder(`Select the role to ${act.toLowerCase()}…`),
      ),
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('br:back_to_members').setLabel('← Back to Members').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('br:submit_members').setLabel(`✅ Confirm & ${act}`).setStyle(ButtonStyle.Success).setDisabled(!ready),
        new ButtonBuilder().setCustomId('br:cancel').setLabel('Cancel').setStyle(ButtonStyle.Danger),
      ),
    ],
  };
}

function summaryEmbed(action, results, roleName) {
  const act = action === 'add' ? 'Added' : 'Removed';
  const embed = new EmbedBuilder()
    .setTitle(`✅ Bulk Role ${act}`)
    .setColor(action === 'add' ? 0x57f287 : 0xed4245)
    .setTimestamp()
    .addFields(
      { name: `✅ ${act} successfully`, value: results.success.length > 0 ? results.success.slice(0, 30).join('\n') + (results.success.length > 30 ? `\n…and ${results.success.length - 30} more` : '') : 'None', inline: true },
      { name: '❌ Failed', value: results.failed.length > 0 ? `${results.failed.length} member(s) — check role hierarchy` : 'None', inline: true },
    )
    .setFooter({ text: `Role: ${roleName}` });
  return { embeds: [embed], components: [] };
}

// ─── Interaction Router ───────────────────────────────────────────────────────

async function handleInteraction(interaction) {
  const uid = interaction.user.id;
  const sub = interaction.customId?.split(':')[1];

  // ── action select ──
  if (sub === 'action') {
    const state = freshState();
    state.action = interaction.values[0];
    setState(uid, state);
    return interaction.update(step2(state.action));
  }

  // ── mode buttons ──
  if (sub === 'mode_role') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    state.mode = 'byrole';
    setState(uid, state);
    return interaction.update(step3ByRole(state));
  }

  if (sub === 'mode_members') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    state.mode = 'members';
    // Fetch members now (deferred update gives us time)
    await interaction.deferUpdate();
    const members = await fetchMemberList(interaction.guild);
    state.allMembers = members;
    state.filteredMembers = members;
    state.page = 0;
    setState(uid, state);
    return interaction.editReply(step3Members(state));
  }

  // ── by-role: filter role selected ──
  if (sub === 'filter_role') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    state.filterRoleId = interaction.values[0];
    setState(uid, state);
    return interaction.update(step3ByRole(state));
  }

  // ── by-role: target role selected ──
  if (sub === 'target_role') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    state.targetRoleId = interaction.values[0];
    setState(uid, state);
    return interaction.update(step3ByRole(state));
  }

  // ── by-role: submit ──
  if (sub === 'submit_byrole') {
    const state = getState(uid);
    if (!state || !state.filterRoleId || !state.targetRoleId) return interaction.update(step1());
    await interaction.deferUpdate();

    // Find members with the filter role
    await interaction.guild.members.fetch();
    const targetMembers = interaction.guild.members.cache
      .filter(m => !m.user.bot && m.roles.cache.has(state.filterRoleId))
      .map(m => m.id);

    const results = await applyRoleChanges(interaction.guild, targetMembers, state.targetRoleId, state.action);
    const role = await interaction.guild.roles.fetch(state.targetRoleId);
    clearState(uid);
    return interaction.editReply(summaryEmbed(state.action, results, role?.name ?? state.targetRoleId));
  }

  // ── members: member multi-select ──
  if (sub === 'member_select') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());

    // The values are the selected IDs on THIS page — update set accordingly
    const { items } = paginate(state.filteredMembers, state.page, PER_PAGE);
    const pageIds = new Set(items.map(m => m.id));

    // Remove all page members from selection, then re-add chosen ones
    for (const id of pageIds) state.selectedMemberIds.delete(id);
    for (const id of interaction.values) state.selectedMemberIds.add(id);

    setState(uid, state);
    return interaction.update(step3Members(state));
  }

  // ── members: pagination ──
  if (sub === 'page_prev') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    state.page = Math.max(0, state.page - 1);
    setState(uid, state);
    return interaction.update(step3Members(state));
  }

  if (sub === 'page_next') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    state.page = state.page + 1;
    setState(uid, state);
    return interaction.update(step3Members(state));
  }

  // ── members: open search modal ──
  if (sub === 'search_open') {
    const modal = new ModalBuilder()
      .setCustomId('br:search_submit')
      .setTitle('Search Members')
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('br:search_query')
            .setLabel('Search by name or username')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('e.g. "John" or "pilot"')
            .setRequired(false),
        ),
      );
    return interaction.showModal(modal);
  }

  // ── members: search submit (modal) ──
  if (sub === 'search_submit') {
    const state = getState(uid);
    if (!state) return interaction.reply({ content: 'Session expired. Please run /bulkrole again.', ephemeral: true });
    const query = interaction.fields.getTextInputValue('br:search_query').trim();
    state.searchQuery = query;
    state.filteredMembers = filterMembers(state.allMembers, query);
    state.page = 0;
    setState(uid, state);
    return interaction.update(step3Members(state));
  }

  // ── members: clear search ──
  if (sub === 'search_clear') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    state.searchQuery = '';
    state.filteredMembers = state.allMembers;
    state.page = 0;
    setState(uid, state);
    return interaction.update(step3Members(state));
  }

  // ── members: done selecting ──
  if (sub === 'done_selecting') {
    const state = getState(uid);
    if (!state || state.selectedMemberIds.size === 0) return interaction.update(step1());
    setState(uid, state);
    return interaction.update(roleSelectForMembers(state));
  }

  // ── members: apply role selected ──
  if (sub === 'apply_role') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    state.applyRoleId = interaction.values[0];
    setState(uid, state);
    return interaction.update(roleSelectForMembers(state));
  }

  // ── members: submit ──
  if (sub === 'submit_members') {
    const state = getState(uid);
    if (!state || !state.applyRoleId || state.selectedMemberIds.size === 0) return interaction.update(step1());
    await interaction.deferUpdate();
    const results = await applyRoleChanges(interaction.guild, state.selectedMemberIds, state.applyRoleId, state.action);
    const role = await interaction.guild.roles.fetch(state.applyRoleId);
    clearState(uid);
    return interaction.editReply(summaryEmbed(state.action, results, role?.name ?? state.applyRoleId));
  }

  // ── back buttons ──
  if (sub === 'back_to_mode') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    return interaction.update(step2(state.action));
  }

  if (sub === 'back_to_members') {
    const state = getState(uid);
    if (!state) return interaction.update(step1());
    return interaction.update(step3Members(state));
  }

  // ── cancel ──
  if (sub === 'cancel') {
    clearState(uid);
    return interaction.update({
      embeds: [new EmbedBuilder().setTitle('❌ Cancelled').setDescription('Bulk role operation cancelled.').setColor(0xed4245)],
      components: [],
    });
  }
}

// ─── Execute ──────────────────────────────────────────────────────────────────

async function execute(interaction) {
  clearState(interaction.user.id); // reset any old state
  await interaction.reply(step1());
}

// ─── Export ───────────────────────────────────────────────────────────────────

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bulkrole')
    .setDescription('Bulk add or remove roles from server members')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  execute,
  handleInteraction,
  prefix: 'br',
};
