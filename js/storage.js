/**
 * CLUTCH Storage Manager — v3 (Firebase & LocalStorage hybrid)
 * Syncs user data to Firestore in the background while caching locally.
 */

const StorageManager = {
  uid: '',

  KEYS: {
    API_KEY: 'clutch_api_key',
    TASKS: 'clutch_tasks',
    STREAK: 'clutch_streak',
    LAST_ACTIVE_DATE: 'clutch_last_active',
    SESSIONS: 'clutch_sessions',
    PROFILE: 'clutch_profile',
    GOOGLE_TOKEN: 'clutch_google_token'
  },

  // ── UID Namespace ─────────────────────────────────────────
  setUserId(uid) {
    this.uid = uid || '';
  },

  getNamespacedKey(key) {
    return this.uid ? `${key}_${this.uid}` : key;
  },

  clearLocal() {
    this.uid = '';
    localStorage.removeItem(this.getNamespacedKey(this.KEYS.GOOGLE_TOKEN));
  },

  setGoogleToken(token) {
    localStorage.setItem(this.getNamespacedKey(this.KEYS.GOOGLE_TOKEN), token);
  },

  getGoogleToken() {
    return localStorage.getItem(this.getNamespacedKey(this.KEYS.GOOGLE_TOKEN)) || '';
  },

  // ── API Key ──────────────────────────────────────────────
  getApiKey()       { return localStorage.getItem(this.KEYS.API_KEY) || ''; },
  setApiKey(k)      { localStorage.setItem(this.KEYS.API_KEY, k.trim()); },
  hasApiKey()       { return !!this.getApiKey(); },
  clearApiKey()     { localStorage.removeItem(this.KEYS.API_KEY); },

  // ── Profile ──────────────────────────────────────────────
  getProfile() {
    try {
      return JSON.parse(localStorage.getItem(this.getNamespacedKey(this.KEYS.PROFILE)) || '{}');
    } catch(e) {
      return {};
    }
  },
  setProfile(p) {
    localStorage.setItem(this.getNamespacedKey(this.KEYS.PROFILE), JSON.stringify(p));
    this.syncProfileToFirestore(p);
  },
  hasProfile() {
    const p = this.getProfile();
    return !!(p.name && p.college && p.year && p.field);
  },

  // ── Tasks ────────────────────────────────────────────────
  getTasks() {
    try {
      return JSON.parse(localStorage.getItem(this.getNamespacedKey(this.KEYS.TASKS)) || '[]');
    } catch (e) {
      return [];
    }
  },

  saveTasks(tasks) {
    localStorage.setItem(this.getNamespacedKey(this.KEYS.TASKS), JSON.stringify(tasks));
  },

  getTaskById(id) {
    return this.getTasks().find(t => t.id === id) || null;
  },

  addTask(task) {
    const tasks = this.getTasks();
    const newTask = {
      id: task.id || 'task_' + Date.now(),
      title: task.title,
      description: task.description || '',
      type: task.type || 'assignment',   // assignment | exam | skill
      deadline: task.deadline || null,
      status: 'pending',
      subtasks: task.subtasks || [],
      resources: task.resources || [],
      tips: task.tips || [],
      chatHistory: task.chatHistory || [],
      createdAt: new Date().toISOString()
    };
    tasks.push(newTask);
    this.saveTasks(tasks);
    this.syncTaskToFirestore(newTask);
    return newTask;
  },

  updateTask(taskId, updates) {
    const tasks = this.getTasks().map(t =>
      t.id === taskId ? { ...t, ...updates } : t
    );
    this.saveTasks(tasks);
    const updated = tasks.find(t => t.id === taskId);
    if (updated) {
      this.syncTaskToFirestore(updated);
    }
    return updated;
  },

  toggleSubtask(taskId, subtaskId) {
    const tasks = this.getTasks().map(t => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        subtasks: t.subtasks.map(s =>
          s.id === subtaskId ? { ...s, done: !s.done } : s
        )
      };
    });
    this.saveTasks(tasks);
    const updated = tasks.find(t => t.id === taskId);
    if (updated) {
      this.syncTaskToFirestore(updated);
    }
  },

  addChatMessage(taskId, role, content) {
    const tasks = this.getTasks().map(t => {
      if (t.id !== taskId) return t;
      const msg = { role, content, time: new Date().toISOString() };
      return { ...t, chatHistory: [...(t.chatHistory || []), msg] };
    });
    this.saveTasks(tasks);
    const updated = tasks.find(t => t.id === taskId);
    if (updated) {
      this.syncTaskToFirestore(updated);
    }
  },

  deleteTask(taskId) {
    this.saveTasks(this.getTasks().filter(t => t.id !== taskId));
    this.deleteTaskFromFirestore(taskId);
  },

  // ── Streak ───────────────────────────────────────────────
  getStreak() {
    return parseInt(localStorage.getItem(this.getNamespacedKey(this.KEYS.STREAK)) || '0', 10);
  },

  updateStreak() {
    const today = new Date().toDateString();
    const lastKey = this.getNamespacedKey(this.KEYS.LAST_ACTIVE_DATE);
    const last  = localStorage.getItem(lastKey);
    let streak  = this.getStreak();

    if (!last) {
      streak = 1;
    } else if (last === today) {
      // already incremented today
    } else {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      streak = new Date(last).toDateString() === yesterday.toDateString()
        ? streak + 1
        : 1;
    }

    localStorage.setItem(this.getNamespacedKey(this.KEYS.STREAK), streak);
    localStorage.setItem(lastKey, today);
    this.syncStatsToFirestore();
    return streak;
  },

  // ── Sessions ─────────────────────────────────────────────
  getSessions() {
    try {
      return JSON.parse(localStorage.getItem(this.getNamespacedKey(this.KEYS.SESSIONS)) || '[]');
    } catch (e) {
      return [];
    }
  },

  saveSession(session) {
    const sessions = this.getSessions();
    sessions.push({ id: 'sess_' + Date.now(), ...session, completedAt: new Date().toISOString() });
    localStorage.setItem(this.getNamespacedKey(this.KEYS.SESSIONS), JSON.stringify(sessions));
    this.updateStreak();
    this.syncSessionsToFirestore();
  },

  // ── Seeding Demo Task ────────────────────────────────────
  seedDemoData() {
    const tasks = this.getTasks();
    if (tasks.length > 0) return;

    this.addTask({
      title: "Calculate Area of Multi-variable Integrals",
      type: "exam",
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 20).toISOString().slice(0, 16),
      description: "Math 202: Exam preparation block covering triple integration, polar transformations, and boundary sketching.",
      subtasks: [
        { id: "st_demo_1", title: "Sketch the integration boundary region", description: "Plot projection equations onto the XY plane first.", estimatedMinutes: 15, done: false },
        { id: "st_demo_2", title: "Practice coordinate change-of-variables", description: "Convert 2 integration sheets from cartesian to polar boundary limits.", estimatedMinutes: 30, done: false },
        { id: "st_demo_3", title: "Verify Jacobian conversion values", description: "Review multi-variable derivative matrices for triple integrals.", estimatedMinutes: 20, done: false }
      ],
      resources: [
        { title: "Paul's Online Math Notes", type: "article", description: "Excellent reference sheets for coordinate limits transformations." },
        { title: "Professor Leonard (YouTube)", type: "video", description: "Clear bounds placement walkthroughs." }
      ],
      tips: [
        "Always check boundary limits before integrating.",
        "Remember the 'r' multiplier factor during polar adjustments!"
      ]
    });
  },

  // ── FIRESTORE SYNC HELPERS (FIRE-AND-FORGET BACKGROUND WRITES) ──
  syncProfileToFirestore(profile) {
    if (!this.uid || !window.db) return;
    window.db.collection('users').doc(this.uid).set({ profile }, { merge: true })
      .catch(e => console.error("Firestore syncProfile error:", e));
  },

  syncTaskToFirestore(task) {
    if (!this.uid || !window.db) return;
    window.db.collection('users').doc(this.uid).collection('tasks').doc(task.id).set(task)
      .catch(e => console.error("Firestore syncTask error:", e));
  },

  deleteTaskFromFirestore(taskId) {
    if (!this.uid || !window.db) return;
    window.db.collection('users').doc(this.uid).collection('tasks').doc(taskId).delete()
      .catch(e => console.error("Firestore deleteTask error:", e));
  },

  syncStatsToFirestore() {
    if (!this.uid || !window.db) return;
    const streak = this.getStreak();
    const lastActive = localStorage.getItem(this.getNamespacedKey(this.KEYS.LAST_ACTIVE_DATE)) || '';
    window.db.collection('users').doc(this.uid).set({ stats: { streak, lastActive } }, { merge: true })
      .catch(e => console.error("Firestore syncStats error:", e));
  },

  syncSessionsToFirestore() {
    if (!this.uid || !window.db) return;
    const sessions = this.getSessions();
    window.db.collection('users').doc(this.uid).set({ sessions }, { merge: true })
      .catch(e => console.error("Firestore syncSessions error:", e));
  },

  // ── FIREBASE STORAGE SYNC ──────────────────────────────────
  async uploadTaskAttachment(taskId, file, fileName) {
    if (!this.uid || !window.storage) {
      return Promise.reject("Firebase Storage not initialized or user not logged in");
    }
    const storageRef = window.storage.ref();
    const fileRef = storageRef.child(`users/${this.uid}/tasks/${taskId}/attachments/${fileName}`);
    
    // Upload file
    const snapshot = await fileRef.put(file);
    return await snapshot.ref.getDownloadURL();
  },

  // ── INITIAL DOWNLOAD & SYNC (ON SIGN IN) ──────────────────
  async loadFromFirestore() {
    if (!this.uid || !window.db) return;

    // Load profile, stats, sessions
    const userDoc = await window.db.collection('users').doc(this.uid).get();
    if (userDoc.exists) {
      const data = userDoc.data();
      if (data.profile) {
        localStorage.setItem(this.getNamespacedKey(this.KEYS.PROFILE), JSON.stringify(data.profile));
      }
      if (data.stats) {
        if (data.stats.streak) localStorage.setItem(this.getNamespacedKey(this.KEYS.STREAK), data.stats.streak);
        if (data.stats.lastActive) localStorage.setItem(this.getNamespacedKey(this.KEYS.LAST_ACTIVE_DATE), data.stats.lastActive);
      }
      if (data.sessions) {
        localStorage.setItem(this.getNamespacedKey(this.KEYS.SESSIONS), JSON.stringify(data.sessions));
      }
    }

    // Load tasks list
    const tasksSnapshot = await window.db.collection('users').doc(this.uid).collection('tasks').get();
    const tasks = [];
    tasksSnapshot.forEach(doc => {
      tasks.push(doc.data());
    });
    
    // Save to namespaced localStorage if database has items
    if (tasks.length > 0) {
      this.saveTasks(tasks);
    }
  }
};

window.StorageManager = StorageManager;
