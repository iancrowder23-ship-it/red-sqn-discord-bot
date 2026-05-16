/**
 * Fetches all guild members and returns lightweight objects.
 * Requires Server Members Intent enabled in the Developer Portal.
 */
async function fetchMemberList(guild) {
  await guild.members.fetch(); // populates the cache
  return guild.members.cache
    .filter(m => !m.user.bot)
    .map(m => ({
      id: m.id,
      displayName: m.displayName,
      username: m.user.username,
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/**
 * Filters a member list by a search query (case-insensitive, matches
 * displayName or username).
 */
function filterMembers(members, query) {
  if (!query) return members;
  const q = query.toLowerCase();
  return members.filter(
    m =>
      m.displayName.toLowerCase().includes(q) ||
      m.username.toLowerCase().includes(q)
  );
}

/**
 * Chunks an array into pages of the given size.
 */
function paginate(arr, page, size) {
  const total = Math.max(1, Math.ceil(arr.length / size));
  const clamped = Math.max(0, Math.min(page, total - 1));
  return {
    items: arr.slice(clamped * size, (clamped + 1) * size),
    page: clamped,
    totalPages: total,
  };
}

/**
 * Apply or remove a role from a list of member IDs.
 * Returns { success: [displayName,...], failed: [id,...] }
 */
async function applyRoleChanges(guild, memberIds, roleId, action) {
  const role = await guild.roles.fetch(roleId);
  if (!role) throw new Error('Role not found');

  const results = { success: [], failed: [] };

  await Promise.allSettled(
    [...memberIds].map(async id => {
      try {
        const member = await guild.members.fetch(id);
        if (action === 'add') await member.roles.add(role);
        else await member.roles.remove(role);
        results.success.push(member.displayName);
      } catch {
        results.failed.push(id);
      }
    })
  );

  return results;
}

module.exports = { fetchMemberList, filterMembers, paginate, applyRoleChanges };
