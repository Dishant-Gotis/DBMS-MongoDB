// localStorage-based dynamic user store
// Admin creates faculty/assistant accounts; they persist across refreshes.

export type AppRole = 'admin' | 'faculty' | 'labAssistant';

export interface AppUser {
  id: string;
  name: string;
  email: string;
  password: string; // plain text for demo purposes
  role: AppRole;
  assignedLabs: string[]; // lab numbers e.g. ['6101', '6202']
  createdAt: string;
}

const STORE_KEY = 'lms_users';

const DEFAULT_ADMIN: AppUser = {
  id: '1', // purely numeric
  name: 'Admin',
  email: 'admin@pccoepune.org',
  password: 'admin123',
  role: 'admin',
  assignedLabs: [],
  createdAt: new Date().toISOString(),
};

function loadUsers(): AppUser[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppUser[];
      // Sanitize old data to prevent PostgreSQL integer cast crashes
      const validUsers = parsed
        .map(u => ({ ...u, id: u.id.replace(/^user-/, '') }))
        .filter(u => {
           const numId = Number(u.id);
           // Drop users with IDs larger than Postgres 32-bit INT max
           return !isNaN(numId) && numId <= 2147483647;
        });
        
      if (validUsers.length > 0) return validUsers;
    }
  } catch {}
  // First run (or all users dropped) — seed with just the admin account
  const initial = [DEFAULT_ADMIN];
  localStorage.setItem(STORE_KEY, JSON.stringify(initial));
  return initial;
}

function saveUsers(users: AppUser[]): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(users));
}

// ── Public API ──────────────────────────────────────────────────────────────

export const userStore = {
  getAll(): AppUser[] {
    return loadUsers();
  },

  getByRole(role: AppRole): AppUser[] {
    return loadUsers().filter(u => u.role === role);
  },

  findByEmail(email: string): AppUser | undefined {
    return loadUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
  },

  validate(email: string, password: string): AppUser | null {
    const user = loadUsers().find(
      u => u.email.toLowerCase() === email.toLowerCase() && u.password === password
    );
    return user ?? null;
  },

  add(user: Omit<AppUser, 'id' | 'createdAt'>): AppUser {
    const users = loadUsers();
    // Generate a simple numeric string ID (6 digits max) so Postgres can parse it
    // within the standard 32-bit integer bounds (max 2,147,483,647).
    const newId = String(Math.floor(Math.random() * 900000) + 100000);
    const newUser: AppUser = {
      ...user,
      id: newId,
      createdAt: new Date().toISOString(),
    };
    saveUsers([...users, newUser]);
    return newUser;
  },

  update(id: string, patch: Partial<Omit<AppUser, 'id' | 'createdAt'>>): void {
    const users = loadUsers().map(u => (u.id === id ? { ...u, ...patch } : u));
    saveUsers(users);
  },

  remove(id: string): void {
    const users = loadUsers().filter(u => u.id !== id);
    saveUsers(users);
  },

  assignLabs(id: string, labNos: string[]): void {
    const users = loadUsers().map(u => (u.id === id ? { ...u, assignedLabs: labNos } : u));
    saveUsers(users);
  },
};
