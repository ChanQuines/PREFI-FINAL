const USERS_STORAGE_KEY = "pms_users_v2";
const LOGIN_ATTEMPTS_KEY = "pms_login_attempts_v1";
const RESET_REPORTS_KEY = "pms_reset_reports_v1";
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60 * 1000;

const DEFAULT_USERS = [
  {
    username: "admin",
    password: "admin123",
    role: "admin",
    fullName: "Chan Quines (Property Manager)",
    createdAt: "2026-11-01T08:00:00.000Z"
  }
  
];

function initUsers() {
  if (!localStorage.getItem(USERS_STORAGE_KEY)) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_USERS));
  }
}

function getUsers() {
  initUsers();
  return JSON.parse(localStorage.getItem(USERS_STORAGE_KEY));
}

function saveUsers(users) {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function createUser(userData) {
  const users = getUsers();
  const cleanUsername = userData.username.trim().toLowerCase();

  if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
    return { success: false, message: "Username already exists." };
  }

  const newUser = {
    username: userData.username.trim(),
    password: userData.password,
    role: userData.role,
    fullName: userData.fullName.trim(),
    createdAt: new Date().toISOString()
  };

  if (userData.role === "user") {
    newUser.tenantProfile = userData.tenantProfile;
  }

  users.push(newUser);
  saveUsers(users);
  return { success: true, message: "Account created successfully." };
}

function updateUserRecord(targetUsername, updatedData) {
  const users = getUsers();
  const index = users.findIndex(
    (u) => u.username.toLowerCase() === targetUsername.toLowerCase()
  );

  if (index === -1) {
    return { success: false, message: "User not found." };
  }

  const existing = users[index];
  existing.fullName = updatedData.fullName.trim() || existing.fullName;

  if (updatedData.password && updatedData.password.trim() !== "") {
    existing.password = updatedData.password.trim();
  }

  if (existing.role === "user" && updatedData.tenantProfile) {
    existing.tenantProfile = {
      ...(existing.tenantProfile || {}),
      ...updatedData.tenantProfile
    };
  }

  users[index] = existing;
  saveUsers(users);
  return { success: true, message: "User record updated successfully." };
}

function deleteUser(username) {
  if (username.toLowerCase() === "admin") {
    return { success: false, message: "Primary admin account cannot be deleted." };
  }

  const users = getUsers();
  const updated = users.filter((u) => u.username.toLowerCase() !== username.toLowerCase());
  saveUsers(updated);
  return { success: true };
}

function getLoginAttemptState() {
  const raw = localStorage.getItem(LOGIN_ATTEMPTS_KEY);
  if (!raw) {
    return { count: 0, lockedUntil: 0 };
  }
  try {
    const state = JSON.parse(raw);
    if (state.lockedUntil && Date.now() >= state.lockedUntil) {
      const resetState = { count: 0, lockedUntil: 0 };
      localStorage.setItem(LOGIN_ATTEMPTS_KEY, JSON.stringify(resetState));
      return resetState;
    }
    return state;
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

function saveLoginAttemptState(state) {
  localStorage.setItem(LOGIN_ATTEMPTS_KEY, JSON.stringify(state));
}

function resetLoginAttempts() {
  saveLoginAttemptState({ count: 0, lockedUntil: 0 });
}

function attemptLogin(username, password) {
  const state = getLoginAttemptState();

  if (state.lockedUntil && Date.now() < state.lockedUntil) {
    const secondsLeft = Math.ceil((state.lockedUntil - Date.now()) / 1000);
    return {
      success: false,
      locked: true,
      secondsLeft,
      message: `Maximum 5 failed login attempts reached. Try again in ${secondsLeft}s or click "Forgot Password?" to contact Admin.`
    };
  }

  const users = getUsers();
  const cleanInput = username.trim().toLowerCase();
  const matchedUser = users.find(
    (u) => u.username.toLowerCase() === cleanInput && u.password === password
  );

  if (!matchedUser) {
    const newCount = (state.count || 0) + 1;
    if (newCount >= MAX_LOGIN_ATTEMPTS) {
      const lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
      saveLoginAttemptState({ count: newCount, lockedUntil });
      return {
        success: false,
        locked: true,
        secondsLeft: 60,
        message: `Account login locked for 60 seconds after 5 failed attempts. Click "Forgot Password?" below to contact Admin.`
      };
    }

    saveLoginAttemptState({ count: newCount, lockedUntil: 0 });
    const remaining = MAX_LOGIN_ATTEMPTS - newCount;
    return {
      success: false,
      locked: false,
      remaining,
      message: `Invalid username or password. (${remaining} attempt${remaining === 1 ? "" : "s"} remaining before lockout)`
    };
  }

  resetLoginAttempts();

  const session = {
    username: matchedUser.username,
    role: matchedUser.role,
    fullName: matchedUser.fullName
  };

  sessionStorage.setItem("session", JSON.stringify(session));
  return { success: true, session };
}

function getResetReports() {
  const raw = localStorage.getItem(RESET_REPORTS_KEY);
  return raw ? JSON.parse(raw) : [];
}

function submitResetReport(report) {
  const reports = getResetReports();
  const now = new Date();
  const formattedTime =
    now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
    " • " +
    now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  reports.unshift({
    id: "REQ-" + (100 + reports.length + 1),
    username: report.username.replace(/^@+/, "").trim(),
    fullName: report.fullName.trim(),
    contactInfo: report.contactInfo.trim(),
    reason: report.reason.trim(),
    submittedAt: formattedTime,
    createdAt: now.toISOString(),
    status: "Pending Admin Reset"
  });

  localStorage.setItem(RESET_REPORTS_KEY, JSON.stringify(reports));
}

function saveResetReports(reports) {
  localStorage.setItem(RESET_REPORTS_KEY, JSON.stringify(reports));
}

function getSession() {
  const savedSession = sessionStorage.getItem("session");
  if (!savedSession) {
    return null;
  }

  try {
    const session = JSON.parse(savedSession);
    const validRoles = ["admin", "staff", "user"];
    if (session && validRoles.includes(session.role)) {
      return session;
    }
  } catch {
    return null;
  }

  return null;
}

function requireRole(allowedRole) {
  const session = getSession();
  if (!session) {
    window.location.href = "../index.html";
    return null;
  }

  if (session.role !== allowedRole) {
    if (session.role === "admin") {
      window.location.href = "admin-dashboard.html";
    } else if (session.role === "staff") {
      window.location.href = "staff-dashboard.html";
    } else if (session.role === "user") {
      window.location.href = "user-dashboard.html";
    }
    return null;
  }

  return session;
}

function logout() {
  sessionStorage.removeItem("session");
  window.location.href = "../index.html";
}