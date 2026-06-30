/**
 * CLUTCH localStorage Manager — v2
 * Tasks now have type, subtasks, resources, chat history
 */

const StorageManager = {
  KEYS: {
    API_KEY: 'clutch_api_key',
    TASKS: 'clutch_tasks',
    STREAK: 'clutch_streak',
    LAST_ACTIVE_DATE: 'clutch_last_active',
    SESSIONS: 'clutch_sessions',
    PROFILE: 'clutch_profile'
  },

  // ── API Key ──────────────────────────────────────────────
  getApiKey()       { return localStorage.getItem(this.KEYS.API_KEY) || ''; },
  setApiKey(k)      { localStorage.setItem(this.KEYS.API_KEY, k.trim()); },
  hasApiKey()       { return !!this.getApiKey(); },
  clearApiKey()     { localStorage.removeItem(this.KEYS.API_KEY); },

  // ── Profile ──────────────────────────────────────────────
  getProfile() {
    try { return JSON.parse(localStorage.getItem(this.KEYS.PROFILE) || '{}'); }
    catch(e) { return {}; }
  },
  setProfile(p) {
    localStorage.setItem(this.KEYS.PROFILE, JSON.stringify(p));
  },
  hasProfile() {
    const p = this.getProfile();
    return !!(p.name && p.college && p.year && p.field);
  },

  // ── Tasks ────────────────────────────────────────────────
  getTasks() {
    try { return JSON.parse(localStorage.getItem(this.KEYS.TASKS) || '[]'); }
    catch (e) { return []; }
  },

  saveTasks(tasks) {
    localStorage.setItem(this.KEYS.TASKS, JSON.stringify(tasks));
  },

  getTaskById(id) {
    return this.getTasks().find(t => t.id === id) || null;
  },

  addTask(task) {
    const tasks = this.getTasks();
    const newTask = {
      id: 'task_' + Date.now(),
      title: task.title,
      description: task.description || '',
      type: task.type || 'assignment',   // assignment | exam | skill
      deadline: task.deadline || null,
      status: 'pending',
      subtasks: task.subtasks || [],
      resources: task.resources || [],
      tips: task.tips || [],
      chatHistory: [],
      createdAt: new Date().toISOString()
    };
    tasks.push(newTask);
    this.saveTasks(tasks);
    return newTask;
  },

  updateTask(taskId, updates) {
    const tasks = this.getTasks().map(t =>
      t.id === taskId ? { ...t, ...updates } : t
    );
    this.saveTasks(tasks);
    return tasks.find(t => t.id === taskId);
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
  },

  addChatMessage(taskId, role, content) {
    const tasks = this.getTasks().map(t => {
      if (t.id !== taskId) return t;
      const msg = { role, content, time: new Date().toISOString() };
      return { ...t, chatHistory: [...(t.chatHistory || []), msg] };
    });
    this.saveTasks(tasks);
  },

  deleteTask(taskId) {
    this.saveTasks(this.getTasks().filter(t => t.id !== taskId));
  },

  // ── Streak ───────────────────────────────────────────────
  getStreak() {
    return parseInt(localStorage.getItem(this.KEYS.STREAK) || '0', 10);
  },

  updateStreak() {
    const today = new Date().toDateString();
    const last  = localStorage.getItem(this.KEYS.LAST_ACTIVE_DATE);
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

    localStorage.setItem(this.KEYS.STREAK, streak);
    localStorage.setItem(this.KEYS.LAST_ACTIVE_DATE, today);
    return streak;
  },

  // ── Sessions ─────────────────────────────────────────────
  getSessions() {
    try { return JSON.parse(localStorage.getItem(this.KEYS.SESSIONS) || '[]'); }
    catch (e) { return []; }
  },

  saveSession(session) {
    const sessions = this.getSessions();
    sessions.push({ id: 'sess_' + Date.now(), ...session, completedAt: new Date().toISOString() });
    localStorage.setItem(this.KEYS.SESSIONS, JSON.stringify(sessions));
    this.updateStreak();
  },

  // ── Seeding Demo Task ────────────────────────────────────
  seedDemoData() {
    const tasks = this.getTasks();
    if (tasks.length > 0) return;

    this.addTask({
      title: "Calculate Area of Multi-variable Integrals",
      type: "exam",
      // Set deadline 20 hours from now to trigger Clutch Mode automatically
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
  }
};

window.StorageManager = StorageManager;
