// In-memory state store for multi-step interactions
// Each user gets their own state, auto-cleaned after 10 minutes

const states = new Map();

function getState(userId) {
  return states.get(userId) ?? null;
}

function setState(userId, state) {
  // Clear any existing timeout
  const existing = states.get(`__timeout_${userId}`);
  if (existing) clearTimeout(existing);

  states.set(userId, state);

  const timeout = setTimeout(() => {
    states.delete(userId);
    states.delete(`__timeout_${userId}`);
  }, 10 * 60 * 1000);

  states.set(`__timeout_${userId}`, timeout);
}

function clearState(userId) {
  const timeout = states.get(`__timeout_${userId}`);
  if (timeout) clearTimeout(timeout);
  states.delete(userId);
  states.delete(`__timeout_${userId}`);
}

function freshState() {
  return {
    action: null,        // 'add' | 'remove'
    mode: null,          // 'byrole' | 'members'
    filterRoleId: null,  // byrole: filter by this role
    targetRoleId: null,  // byrole: apply/remove this role
    allMembers: [],      // members mode: full list [{id, displayName, username}]
    filteredMembers: [], // members mode: after search filter
    selectedMemberIds: new Set(),
    page: 0,
    searchQuery: '',
    applyRoleId: null,   // members mode: role to apply
  };
}

module.exports = { getState, setState, clearState, freshState };
