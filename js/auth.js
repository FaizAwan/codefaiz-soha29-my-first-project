/* =========================================================
   auth.js - Login, logout and password hashing.
   Passwords are NEVER stored in plain text. We store a
   SHA-256 hash (plus a random salt) using the Web Crypto API.
   ========================================================= */
const Auth = (() => {
  const SESSION_KEY = "sms_session";

  // Turn a password + salt into a SHA-256 hex string
  async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(salt + password);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, "0")).join("");
  }

  function randomSalt() {
    const arr = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join("");
  }

  // Create a user with a hashed password
  async function createUser({ username, password, role, name, linkedId = null }) {
    const salt = randomSalt();
    const hash = await hashPassword(password, salt);
    return DB.insert("users", { username, role, name, salt, hash, linkedId });
  }

  // Seed demo users on first run
  async function seed() {
    if (DB.read("users").length) return;
    await createUser({ username: "admin", password: "admin123", role: "admin", name: "Principal Admin" });
    await createUser({ username: "teacher1", password: "teacher123", role: "teacher", name: "Ms. Sara Khan" });
    await createUser({ username: "student1", password: "student123", role: "student", name: "Ali Ahmed", linkedId: 1 });
    await createUser({ username: "parent1", password: "parent123", role: "parent", name: "Mr. Ahmed", linkedId: 1 });
  }

  async function login(username, password) {
    const user = DB.read("users").find(u => u.username === username);
    if (!user) return null;
    const hash = await hashPassword(password, user.salt);
    if (hash !== user.hash) return null;
    const session = { id: user.id, username: user.username, role: user.role, name: user.name, linkedId: user.linkedId };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function current() {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  }
  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  return { seed, login, logout, current, createUser, hashPassword };
})();