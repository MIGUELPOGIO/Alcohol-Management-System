const Auth = (() => {
  const SESSION_KEY = "ams_session";
  const USERS_KEY = "ams_users";
  const USERS_VERSION_KEY = "ams_users_version";
  const USERS_VERSION = 3;

  const ROLES = {
    super_admin: {
      label: "Super Admin / Owner",
      permissions: [
        "view_analytics",
        "view_financials",
        "view_products",
        "create_product",
        "edit_product",
        "delete_product",
        "manage_users",
        "manage_profile",
      ],
    },
    manager: {
      label: "Manager",
      permissions: [
        "view_analytics",
        "view_financials",
        "view_products",
        "create_product",
        "edit_product",
        "delete_product",
        "manage_profile",
      ],
    },
    bartender: {
      label: "Bartender",
      permissions: ["view_products", "manage_profile"],
    },
  };

  const defaultUsers = [
    {
      id: 1,
      name: "Alex Morgan",
      email: "owner@ams.com",
      password: "owner123",
      roleKey: "super_admin",
      phone: "+1 (555) 123-4567",
      department: "Operations",
      jobTitle: "Business Owner",
      bio: "Oversees all bar operations, inventory, staff, and business performance.",
      joined: "Jan 15, 2024",
      status: "active",
    },
    {
      id: 2,
      name: "Sarah Chen",
      email: "manager@ams.com",
      password: "manager123",
      roleKey: "manager",
      phone: "+1 (555) 987-6543",
      department: "Inventory",
      jobTitle: "Inventory Manager",
      bio: "Manages stock levels, product catalog, and inventory analytics.",
      joined: "Mar 8, 2024",
      status: "active",
    },
    {
      id: 3,
      name: "Jamie Rivera",
      email: "bartender@ams.com",
      password: "bartender123",
      roleKey: "bartender",
      phone: "+1 (555) 456-7890",
      department: "Bar Service",
      jobTitle: "Head Bartender",
      bio: "Checks stock availability and prepares drinks during service hours.",
      joined: "Jun 1, 2024",
      status: "active",
    },
  ];

  function getRoleLabel(roleKey) {
    return ROLES[roleKey]?.label || roleKey;
  }

  function hasPermission(roleKey, permission) {
    return ROLES[roleKey]?.permissions.includes(permission) ?? false;
  }

  function can(session, permission) {
    if (!session?.roleKey) return false;
    return hasPermission(session.roleKey, permission);
  }

  function migrateUsers() {
    const version = parseInt(localStorage.getItem(USERS_VERSION_KEY) || "0", 10);
    if (version >= USERS_VERSION) return;

    localStorage.setItem(USERS_KEY, JSON.stringify(defaultUsers));
    localStorage.setItem(USERS_VERSION_KEY, String(USERS_VERSION));
  }

  function initUsers() {
    migrateUsers();
    if (!localStorage.getItem(USERS_KEY)) {
      localStorage.setItem(USERS_KEY, JSON.stringify(defaultUsers));
      localStorage.setItem(USERS_VERSION_KEY, String(USERS_VERSION));
    }
  }

  function getUsers() {
    initUsers();
    return JSON.parse(localStorage.getItem(USERS_KEY));
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function buildSession(user) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      roleKey: user.roleKey,
      role: getRoleLabel(user.roleKey),
      phone: user.phone,
      department: user.department,
      jobTitle: user.jobTitle,
      bio: user.bio,
      joined: user.joined,
      loginAt: new Date().toISOString(),
    };
  }

  function updateSessionStorage(session) {
    if (localStorage.getItem(SESSION_KEY)) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
    if (sessionStorage.getItem(SESSION_KEY)) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  }

  function login(email, password, remember = false) {
    const users = getUsers();
    const user = users.find(
      (u) =>
        u.email.toLowerCase() === email.toLowerCase() &&
        u.password === password &&
        u.status !== "inactive"
    );

    if (!user) {
      return { success: false, message: "Invalid email or password. Please try again." };
    }

    const session = buildSession(user);
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(SESSION_KEY, JSON.stringify(session));

    return { success: true, user: session };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  function isLoggedIn() {
    return !!(localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY));
  }

  function getSession() {
    const data = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!data) return null;

    const session = JSON.parse(data);
    if (!session.roleKey && session.role) {
      const match = Object.entries(ROLES).find(([, r]) => r.label === session.role);
      if (match) session.roleKey = match[0];
    }
    if (session.roleKey && !session.role) {
      session.role = getRoleLabel(session.roleKey);
    }
    return session;
  }

  function requireAuth() {
    if (!isLoggedIn()) {
      window.location.href = "index.html";
      return null;
    }
    return getSession();
  }

  function requirePermission(permission) {
    const session = requireAuth();
    if (!session) return null;
    if (!can(session, permission)) {
      return { denied: true, session };
    }
    return session;
  }

  function updateProfile(updates) {
    const session = getSession();
    if (!session) return { success: false, message: "Not logged in." };

    const users = getUsers();
    const idx = users.findIndex((u) => u.id === session.id);
    if (idx === -1) return { success: false, message: "User not found." };

    if (updates.email && updates.email !== session.email) {
      const exists = users.some((u) => u.email.toLowerCase() === updates.email.toLowerCase() && u.id !== session.id);
      if (exists) return { success: false, message: "Email already in use." };
    }

    const { roleKey, ...safeUpdates } = updates;
    users[idx] = { ...users[idx], ...safeUpdates };
    saveUsers(users);

    const updatedSession = {
      ...session,
      name: users[idx].name,
      email: users[idx].email,
      phone: users[idx].phone,
      department: users[idx].department,
      jobTitle: users[idx].jobTitle,
      bio: users[idx].bio,
    };
    updateSessionStorage(updatedSession);

    return { success: true, user: updatedSession };
  }

  function changePassword(currentPassword, newPassword) {
    const session = getSession();
    if (!session) return { success: false, message: "Not logged in." };

    const users = getUsers();
    const idx = users.findIndex((u) => u.id === session.id);
    if (idx === -1) return { success: false, message: "User not found." };

    if (users[idx].password !== currentPassword) {
      return { success: false, message: "Current password is incorrect." };
    }

    if (newPassword.length < 6) {
      return { success: false, message: "New password must be at least 6 characters." };
    }

    users[idx].password = newPassword;
    saveUsers(users);
    return { success: true };
  }

  function createUser(userData) {
    const session = getSession();
    if (!can(session, "manage_users")) {
      return { success: false, message: "You do not have permission to manage users." };
    }

    const users = getUsers();
    if (users.some((u) => u.email.toLowerCase() === userData.email.toLowerCase())) {
      return { success: false, message: "Email already in use." };
    }

    if (!ROLES[userData.roleKey]) {
      return { success: false, message: "Invalid role selected." };
    }

    const id = users.length ? Math.max(...users.map((u) => u.id)) + 1 : 1;
    const newUser = {
      id,
      name: userData.name,
      email: userData.email,
      password: userData.password,
      roleKey: userData.roleKey,
      phone: userData.phone || "",
      department: userData.department || "",
      joined: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      status: "active",
    };

    users.push(newUser);
    saveUsers(users);
    return { success: true, user: { ...newUser, password: undefined } };
  }

  function updateUser(id, updates) {
    const session = getSession();
    if (!can(session, "manage_users")) {
      return { success: false, message: "You do not have permission to manage users." };
    }

    const users = getUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return { success: false, message: "User not found." };

    if (updates.email && users.some((u) => u.email.toLowerCase() === updates.email.toLowerCase() && u.id !== id)) {
      return { success: false, message: "Email already in use." };
    }

    if (updates.roleKey && !ROLES[updates.roleKey]) {
      return { success: false, message: "Invalid role selected." };
    }

    if (id === session.id && updates.status === "inactive") {
      return { success: false, message: "You cannot deactivate your own account." };
    }

    if (id === session.id && updates.roleKey && updates.roleKey !== session.roleKey) {
      return { success: false, message: "You cannot change your own role." };
    }

    users[idx] = { ...users[idx], ...updates };
    saveUsers(users);
    return { success: true, user: { ...users[idx], password: undefined } };
  }

  function deleteUser(id) {
    const session = getSession();
    if (!can(session, "manage_users")) {
      return { success: false, message: "You do not have permission to manage users." };
    }

    if (id === session.id) {
      return { success: false, message: "You cannot delete your own account." };
    }

    const users = getUsers().filter((u) => u.id !== id);
    saveUsers(users);
    return { success: true };
  }

  function getAssignableRoles() {
    return Object.entries(ROLES).map(([key, role]) => ({ key, label: role.label }));
  }

  initUsers();

  return {
    ROLES,
    login,
    logout,
    isLoggedIn,
    getSession,
    requireAuth,
    requirePermission,
    updateProfile,
    changePassword,
    can,
    hasPermission,
    getRoleLabel,
    getUsers,
    createUser,
    updateUser,
    deleteUser,
    getAssignableRoles,
  };
})();
