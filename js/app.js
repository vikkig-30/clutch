/**
 * CLUTCH App Orchestrator — v2
 * Screens: onboarding → dashboard → create-task → task-detail → clutch-mode → focus-timer → celebration
 */

document.addEventListener('DOMContentLoaded', () => App.init());

const App = {
  // ── State ────────────────────────────────────────────────
  activeTaskId: null,
  timerTaskId: null,
  timerDiagnosis: null,

  // ── Boot ─────────────────────────────────────────────────
  init() {
    this.setupNav();
    this.setupAuth();
    this.setupOnboarding();
    this.setupProfile();
    this.setupCreateTask();
    this.setupFocusTimer();
    this.setupCelebration();

    // Wait until Firebase SDK fetches config and initializes
    document.addEventListener('firebase-ready', () => {
      if (window.Auth) {
        window.Auth.listenAuthState(
          (user) => {
            // User signed in
            const headerControls = document.getElementById('header-user-controls');
            if (headerControls) headerControls.classList.remove('hidden');

            // Populate user avatar & name in header
            const avatarEl = document.getElementById('user-avatar');
            const nameEl = document.getElementById('user-first-name');
            if (avatarEl && user.photoURL) avatarEl.src = user.photoURL;
            if (nameEl) {
              const firstName = (user.displayName || "Student").split(' ')[0];
              nameEl.innerText = firstName;
            }

            // Pre-fill name in onboarding
            const inputName = document.getElementById('input-name');
            if (inputName && !inputName.value) {
              inputName.value = user.displayName || "";
            }

            if (!window.StorageManager.hasProfile()) {
              this.showScreen('onboarding');
            } else {
              window.StorageManager.seedDemoData();
              this.showScreen('dashboard');
            }
          },
          () => {
            // User signed out
            const headerControls = document.getElementById('header-user-controls');
            if (headerControls) headerControls.classList.add('hidden');
            this.showScreen('auth-screen');
          }
        );
      }
    });
  },

  // ── Screen Router ────────────────────────────────────────
  showScreen(id) {
    document.querySelectorAll('.app-screen').forEach(s => s.classList.add('hidden'));
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');

    if (id === 'dashboard') this.renderDashboard();
    if (id === 'user-profile') this.renderUserProfile();
  },

  // ── Global Nav (data-target buttons) ────────────────────
  setupNav() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-target]');
      if (btn) this.showScreen(btn.getAttribute('data-target'));
    });
  },

  // ── AUTH SIGN-IN ─────────────────────────────────────────
  setupAuth() {
    document.getElementById('btn-google-signin')?.addEventListener('click', (e) => {
      if (window.Auth) {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.innerHTML = '<div class="loader" style="width:16px;height:16px;display:inline-block;"></div> Signing in...';
        window.Auth.signInWithGoogle().catch(() => {
          btn.disabled = false;
          btn.innerHTML = '<img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" style="width:18px;height:18px;"> Continue with Google';
        });
      }
    });

    document.getElementById('btn-signout')?.addEventListener('click', () => {
      if (window.Auth && confirm("Sign out of CLUTCH?")) {
        window.Auth.signOut();
      }
    });
  },

  // ── PROFILE SECTION ──────────────────────────────────────
  setupProfile() {
    // Gear button navigation
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      this.showScreen('user-profile');
    });

    // Profile chip navigation in header
    document.getElementById('user-profile-chip')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-signout')) return; // let standard signout handle it
      this.showScreen('user-profile');
    });

    // Profile form submit
    document.getElementById('profile-edit-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const name    = document.getElementById('profile-input-name').value.trim();
      const college = document.getElementById('profile-input-college').value.trim();
      const year    = document.getElementById('profile-input-year').value;
      const field   = document.getElementById('profile-input-field').value.trim();
      const style   = document.getElementById('profile-input-style').value;
      const barrier = document.getElementById('profile-input-barrier').value;

      const sleepStart = document.getElementById('profile-input-sleep-start').value;
      const sleepEnd   = document.getElementById('profile-input-sleep-end').value;
      const classStart = document.getElementById('profile-input-class-start').value;
      const classEnd   = document.getElementById('profile-input-class-end').value;

      window.StorageManager.setProfile({
        name, college, year, field, style, barrier,
        routine: {
          sleep: { start: sleepStart, end: sleepEnd },
          classes: { start: classStart, end: classEnd }
        }
      });
      this.cachedDigest = null; // Clear cached dashboard digest to update AI coach welcome
      
      // Update header username
      const nameEl = document.getElementById('user-first-name');
      if (nameEl) nameEl.innerText = name.split(' ')[0];

      alert("Profile updated successfully!");
      this.showScreen('dashboard');
    });

    // Cancel edit
    document.getElementById('btn-profile-cancel')?.addEventListener('click', () => {
      this.showScreen('dashboard');
    });

    // Profile signout
    document.getElementById('btn-profile-signout')?.addEventListener('click', () => {
      if (window.Auth && confirm("Sign out of CLUTCH?")) {
        window.Auth.signOut();
      }
    });
  },

  renderUserProfile() {
    const user = window.auth?.currentUser;
    const p = window.StorageManager.getProfile();

    // Populate user metadata
    const avatarEl = document.getElementById('profile-pic');
    const nameEl = document.getElementById('profile-user-name');
    const emailEl = document.getElementById('profile-user-email');

    if (avatarEl && user && user.photoURL) avatarEl.src = user.photoURL;
    if (nameEl) nameEl.innerText = p.name || user?.displayName || "Student";
    if (emailEl) emailEl.innerText = user?.email || "No email available";

    // Populate inputs
    const inputName = document.getElementById('profile-input-name');
    const inputCollege = document.getElementById('profile-input-college');
    const inputYear = document.getElementById('profile-input-year');
    const inputField = document.getElementById('profile-input-field');
    const inputStyle = document.getElementById('profile-input-style');
    const inputBarrier = document.getElementById('profile-input-barrier');

    if (inputName) inputName.value = p.name || user?.displayName || "";
    if (inputCollege) inputCollege.value = p.college || "";
    if (inputYear) inputYear.value = p.year || "2";
    if (inputField) inputField.value = p.field || "";
    if (inputStyle) inputStyle.value = p.style || "practical";
    if (inputBarrier) inputBarrier.value = p.barrier || "procrastination";

    // Populate routine inputs
    const sleepStartEl = document.getElementById('profile-input-sleep-start');
    const sleepEndEl   = document.getElementById('profile-input-sleep-end');
    const classStartEl = document.getElementById('profile-input-class-start');
    const classEndEl   = document.getElementById('profile-input-class-end');

    const routine = p.routine || { sleep: { start: '23:00', end: '07:00' }, classes: { start: '09:00', end: '16:00' } };
    if (sleepStartEl) sleepStartEl.value = routine.sleep?.start || '23:00';
    if (sleepEndEl)   sleepEndEl.value   = routine.sleep?.end || '07:00';
    if (classStartEl) classStartEl.value = routine.classes?.start || '09:00';
    if (classEndEl)   classEndEl.value   = routine.classes?.end || '16:00';

    lucide.createIcons();
  },

  // ── ONBOARDING ───────────────────────────────────────────
  setupOnboarding() {
    document.getElementById('onboarding-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const name    = document.getElementById('input-name').value.trim();
      const college = document.getElementById('input-college').value.trim();
      const year    = document.getElementById('input-year').value;
      const field   = document.getElementById('input-field').value.trim();

      const sleepStart = document.getElementById('input-sleep-start').value;
      const sleepEnd   = document.getElementById('input-sleep-end').value;
      const classStart = document.getElementById('input-class-start').value;
      const classEnd   = document.getElementById('input-class-end').value;

      window.StorageManager.setProfile({
        name, college, year, field,
        style: 'practical',
        barrier: 'procrastination',
        routine: {
          sleep: { start: sleepStart, end: sleepEnd },
          classes: { start: classStart, end: classEnd }
        }
      });
      window.StorageManager.seedDemoData();
      
      // Update header username
      const nameEl = document.getElementById('user-first-name');
      if (nameEl) nameEl.innerText = name.split(' ')[0];

      this.showScreen('dashboard');
    });
  },

  // ── DASHBOARD ────────────────────────────────────────────
  renderDashboard() {
    // Stats
    document.getElementById('stat-streak').innerText  = window.StorageManager.getStreak();
    document.getElementById('stat-sessions').innerText = window.StorageManager.getSessions().length;

    // Task list
    const tasks = window.StorageManager.getTasks();
    const container = document.getElementById('tasks-container');
    container.innerHTML = '';

    const digestCard = document.getElementById('dashboard-digest');
    const digestText = document.getElementById('dashboard-digest-text');

    if (tasks.length === 0) {
      if (digestCard) digestCard.classList.add('hidden');
      container.innerHTML = `
        <div class="empty-state">
          <i data-lucide="inbox"></i>
          <p>No tasks yet. Add an assignment, exam, or skill you want to learn.</p>
          <button class="btn btn-primary" data-target="create-task"><i data-lucide="plus"></i> Add Task</button>
        </div>`;
      lucide.createIcons();
      return;
    }

    // Render Daily AI Digest Card
    if (digestCard && digestText) {
      const tasksSummary = tasks.map(t => {
        const status = t.status === 'completed' ? 'Completed' : 'Pending';
        const subtasksCount = t.subtasks?.length || 0;
        const doneCount = t.subtasks?.filter(s => s.done).length || 0;
        const deadlineText = t.deadline ? this.fmtDeadline(t.deadline) : 'No deadline';
        return `- "${t.title}" (${t.type}), Status: ${status}, Deadline: ${deadlineText}, Subtasks: ${doneCount}/${subtasksCount} done.`;
      }).join('\n');

      if (this.cachedDigest) {
        digestText.innerText = this.cachedDigest;
        digestCard.classList.remove('hidden');
      } else {
        digestCard.classList.remove('hidden');
        digestText.innerHTML = '<div class="loader" style="width:14px;height:14px;"></div> Analyzing your schedule...';
        
        window.Agents.runDigestAgent(tasksSummary)
          .then(reply => {
            this.cachedDigest = reply;
            digestText.innerText = reply;
          })
          .catch(err => {
            console.error('Failed to load digest:', err);
            digestCard.classList.add('hidden');
          });
      }
    } else if (digestCard) {
      digestCard.classList.add('hidden');
    }

    // Sort: pending first, then by deadline
    const sorted = [...tasks].sort((a, b) => {
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (a.status !== 'completed' && b.status === 'completed') return -1;
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return new Date(a.deadline) - new Date(b.deadline);
    });

    sorted.forEach(task => container.appendChild(this.buildTaskCard(task)));
    lucide.createIcons();
  },

  buildTaskCard(task) {
    const card = document.createElement('div');
    card.className = `task-card ${task.status === 'completed' ? 'completed' : ''}`;

    const { label: urgLabel, cls: urgCls, hoursLeft } = this.getUrgency(task);
    const total   = task.subtasks?.length || 0;
    const done    = task.subtasks?.filter(s => s.done).length || 0;
    const pct     = total > 0 ? Math.round((done / total) * 100) : 0;
    const typeIcon = { assignment: 'file-text', exam: 'book-open', skill: 'wrench' }[task.type] || 'file-text';
    const typeLabel = { assignment: 'Assignment', exam: 'Exam Prep', skill: 'Skill' }[task.type] || 'Task';

    const hasActiveClutch = task.clutchTriage && task.clutchTriage.active;
    const isClutchReady = hasActiveClutch || (task.status !== 'completed' && task.deadline && hoursLeft !== null && hoursLeft < 24);

    card.innerHTML = `
      <div class="task-card-header">
        <div class="task-type-badge type-${task.type}">
          <i data-lucide="${typeIcon}"></i> ${typeLabel}
        </div>
        ${task.status !== 'completed'
          ? `<span class="badge ${urgCls}">${urgLabel}</span>`
          : `<span class="badge status-done"><i data-lucide="check-circle"></i> Done</span>`}
      </div>

      <h3 class="task-title-text">${this.esc(task.title)}</h3>
      ${task.description ? `<p class="task-desc-text">${this.esc(task.description.slice(0, 120))}${task.description.length > 120 ? '…' : ''}</p>` : ''}

      ${total > 0 ? `
        <div class="progress-bar-wrapper">
          <div class="progress-bar-track">
            <div class="progress-bar-fill" style="width:${pct}%"></div>
          </div>
          <span class="progress-label">${done}/${total} subtasks</span>
        </div>` : ''}

      <div class="task-card-footer">
        ${task.deadline ? `<span class="deadline-label"><i data-lucide="clock"></i> ${this.fmtDeadline(task.deadline)}</span>` : '<span></span>'}
        <div class="task-actions">
          ${task.status !== 'completed' ? `
            ${isClutchReady ? `
              <button class="btn btn-accent btn-sm btn-clutch-trigger ${hasActiveClutch ? 'pulse-clutch' : ''}" data-id="${task.id}">
                <i data-lucide="zap"></i> ${hasActiveClutch ? 'Resume Clutch' : 'Clutch'}
              </button>
            ` : ''}
            <button class="btn btn-primary btn-sm btn-open-task" data-id="${task.id}"><i data-lucide="arrow-right"></i> Open</button>
          ` : `<button class="btn btn-secondary btn-sm btn-reopen" data-id="${task.id}">Reopen</button>`}
          <button class="btn btn-danger-outline btn-icon btn-sm btn-delete" data-id="${task.id}" title="Delete"><i data-lucide="trash-2"></i></button>
        </div>
      </div>`;

    // events
    card.querySelector('.btn-open-task')?.addEventListener('click', () => this.openTaskDetail(task.id));
    card.querySelector('.btn-clutch-trigger')?.addEventListener('click', () => this.openClutchMode(task.id));
    card.querySelector('.btn-reopen')?.addEventListener('click', () => {
      this.cachedDigest = null;
      window.StorageManager.updateTask(task.id, { status: 'pending' });
      this.renderDashboard();
    });
    card.querySelector('.btn-delete')?.addEventListener('click', () => {
      if (confirm('Delete this task?')) {
        this.cachedDigest = null;
        window.StorageManager.deleteTask(task.id);
        this.renderDashboard();
      }
    });

    return card;
  },

  // ── CREATE TASK ──────────────────────────────────────────
  setupCreateTask() {
    // Initialize Flatpickr calendar interface
    if (window.flatpickr) {
      window.flatpickr('#task-deadline', {
        enableTime: true,
        dateFormat: "Y-m-d H:i",
        altInput: true,
        altFormat: "F j, Y - h:i K",
        theme: "dark",
        minDate: "today"
      });
    }

    // Type selector buttons
    document.querySelectorAll('.type-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const selectedType = btn.dataset.type;
        document.getElementById('selected-type').value = selectedType;

        const uploadGroup = document.getElementById('file-upload-group');
        const personalToggle = document.getElementById('personal-toggle-group');
        const genBtn = document.getElementById('btn-generate-plan');

        // Reset toggles by default
        if (personalToggle) personalToggle.classList.add('hidden');
        if (genBtn) genBtn.innerHTML = '<i data-lucide="cpu"></i> Generate AI Plan';

        if (uploadGroup) {
          if (selectedType === 'skill' || selectedType === 'personal') {
            uploadGroup.classList.add('hidden');
            // Clear any selected file when hiding the option
            this.selectedAssignmentFile = null;
            const fileInput = document.getElementById('task-file-upload');
            if (fileInput) fileInput.value = '';
            const filePreview = document.getElementById('file-upload-preview');
            if (filePreview) filePreview.classList.add('hidden');
          } else {
            uploadGroup.classList.remove('hidden');
          }
        }

        if (selectedType === 'personal') {
          if (personalToggle) personalToggle.classList.remove('hidden');
          const mode = document.querySelector('input[name="personal-plan-mode"]:checked')?.value || 'manual';
          if (genBtn) {
            if (mode === 'manual') {
              genBtn.innerHTML = '<i data-lucide="plus"></i> Add Personal Task';
            } else {
              genBtn.innerHTML = '<i data-lucide="cpu"></i> Generate AI Plan';
            }
          }
        }

        // Customize deadline label text
        const deadlineLabel = document.querySelector('label[for="task-deadline"]');
        if (deadlineLabel) {
          if (selectedType === 'exam') {
            deadlineLabel.innerHTML = 'Exam Date & Time <span style="color:var(--danger);">* (Required)</span>';
          } else if (selectedType === 'assignment') {
            deadlineLabel.innerText = 'Deadline (optional — defaults to 7 days from now)';
          } else {
            deadlineLabel.innerText = 'Deadline (optional)';
          }
        }

        lucide.createIcons();
      });
    });

    // Listen to personal mode toggles
    document.querySelectorAll('input[name="personal-plan-mode"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        const genBtn = document.getElementById('btn-generate-plan');
        if (genBtn) {
          if (e.target.value === 'manual') {
            genBtn.innerHTML = '<i data-lucide="plus"></i> Add Personal Task';
          } else {
            genBtn.innerHTML = '<i data-lucide="cpu"></i> Generate AI Plan';
          }
          lucide.createIcons();
        }
      });
    });

    // File input handlers
    const fileZone = document.getElementById('file-upload-zone');
    const fileInput = document.getElementById('task-file-upload');
    const filePreview = document.getElementById('file-upload-preview');
    const previewName = document.getElementById('file-preview-name');
    const removeFileBtn = document.getElementById('btn-remove-file');

    this.selectedAssignmentFile = null;

    fileZone?.addEventListener('click', (e) => {
      if (e.target.closest('#file-upload-preview') || e.target.closest('#btn-remove-file')) return;
      fileInput?.click();
    });

    // Drag-over styling
    fileZone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      fileZone.style.borderColor = 'var(--primary)';
      fileZone.style.background = 'rgba(124, 58, 237, 0.05)';
    });

    fileZone?.addEventListener('dragleave', () => {
      fileZone.style.borderColor = 'var(--border)';
      fileZone.style.background = 'transparent';
    });

    fileZone?.addEventListener('drop', (e) => {
      e.preventDefault();
      fileZone.style.borderColor = 'var(--border)';
      fileZone.style.background = 'transparent';
      
      const file = e.dataTransfer?.files?.[0];
      if (file) this.handleFileSelected(file);
    });

    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (file) this.handleFileSelected(file);
    });

    removeFileBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.selectedAssignmentFile = null;
      if (fileInput) fileInput.value = '';
      filePreview?.classList.add('hidden');
    });

    // AI Generate Plan button
    document.getElementById('btn-generate-plan')?.addEventListener('click', () => this.generatePlan());

    // Save task button
    document.getElementById('btn-save-task')?.addEventListener('click', () => this.saveGeneratedTask());
  },

  handleFileSelected(file) {
    if (file.size > 4 * 1024 * 1024) {
      alert("File size exceeds 4MB. Please upload a smaller PDF or image.");
      return;
    }
    this.selectedAssignmentFile = file;
    const filePreview = document.getElementById('file-upload-preview');
    const previewName = document.getElementById('file-preview-name');
    if (previewName) previewName.innerText = file.name;
    filePreview?.classList.remove('hidden');
    lucide.createIcons();
  },

  async generatePlan() {
    const description = document.getElementById('task-description').value.trim();
    const type        = document.getElementById('selected-type').value || 'assignment';
    let deadline      = document.getElementById('task-deadline').value;

    // ENFORCE EXAM DEADLINE RULE
    if (type === 'exam' && !deadline) {
      alert("Exam preparations require a deadline (specifically, the date/time of the exam)!");
      const dlInput = document.getElementById('task-deadline');
      if (dlInput) dlInput.focus();
      return;
    }

    // ENFORCE ASSIGNMENT DEFAULT DEADLINE
    if (type === 'assignment' && !deadline) {
      // 7 days from now
      const defaultDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      deadline = defaultDate.toISOString().slice(0, 16); // format: YYYY-MM-DDTHH:MM
    }

    if (!description && !this.selectedAssignmentFile) {
      return alert('Please describe your task or upload an assignment sheet first.');
    }

    // PERSONAL MANUAL INSTANT SAVE ROUTE
    if (type === 'personal') {
      const mode = document.querySelector('input[name="personal-plan-mode"]:checked')?.value || 'manual';
      if (mode === 'manual') {
        const taskId = 'task_' + Date.now();
        window.StorageManager.addTask({
          id: taskId,
          title: description.slice(0, 50) + (description.length > 50 ? '...' : ''),
          description,
          type: 'personal',
          deadline: deadline || null,
          subtasks: [],
          resources: [],
          tips: []
        });

        // Trigger Google Calendar Scheduling
        this.scheduleTaskOnGoogleCalendar(taskId);

        // Clear values
        document.getElementById('task-description').value = '';
        document.getElementById('task-deadline').value = '';
        this.showScreen('dashboard');
        return;
      }
    }

    const btn        = document.getElementById('btn-generate-plan');
    const preview    = document.getElementById('plan-preview');
    const loader     = document.getElementById('plan-loader');
    const loaderText = loader?.querySelector('p');

    btn.disabled = true;
    preview.classList.add('hidden');
    loader.classList.remove('hidden');

    try {
      let fileData = null;
      let fileMime = null;

      if (this.selectedAssignmentFile) {
        if (loaderText) loaderText.innerText = "Scanning document and parsing instructions...";
        const file = this.selectedAssignmentFile;
        fileMime = file.type;
        
        fileData = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = e => reject(e);
          reader.readAsDataURL(file);
        });
      } else {
        if (loaderText) loaderText.innerText = "AI is building your study plan...";
      }

      const plan = await window.Agents.runAutoPlanAgent(description, type, fileData, fileMime);
      window._pendingPlan = { plan, type, deadline, description };

      // Populate preview
      document.getElementById('preview-title').value = plan.title;

      // Subtasks
      const stList = document.getElementById('preview-subtasks');
      stList.innerHTML = plan.subtasks.map(s => `
        <div class="preview-subtask">
          <i data-lucide="circle" class="subtask-dot"></i>
          <div>
            <strong>${this.esc(s.title)}</strong>
            <span class="breakdown-time">${s.estimatedMinutes}m</span>
            <p>${this.esc(s.description)}</p>
          </div>
        </div>`).join('');

      // Resources
      const resList = document.getElementById('preview-resources');
      resList.innerHTML = plan.resources.map(r => `
        <div class="resource-chip">
          <i data-lucide="${r.type === 'video' ? 'youtube' : r.type === 'tool' ? 'tool' : 'link'}"></i>
          <span><strong>${this.esc(r.title)}</strong> — ${this.esc(r.description)}</span>
        </div>`).join('');

      // Tips
      const tipList = document.getElementById('preview-tips');
      tipList.innerHTML = plan.tips.map(t => `<li>${this.esc(t)}</li>`).join('');

      loader.classList.add('hidden');
      preview.classList.remove('hidden');
      lucide.createIcons();
    } catch (err) {
      loader.classList.add('hidden');
      alert('Failed to generate plan: ' + err.message);
    } finally {
      btn.disabled = false;
      if (loaderText) loaderText.innerText = "AI is building your plan...";
    }
  },

  async saveGeneratedTask() {
    if (!window._pendingPlan) return alert('Please generate a plan first.');
    const { plan, type, deadline, description } = window._pendingPlan;
    const titleEl = document.getElementById('preview-title');
    const title   = titleEl.value.trim() || plan.title;

    const btn = document.getElementById('btn-save-task');
    btn.disabled = true;
    btn.innerHTML = '<div class="loader" style="width:14px;height:14px;display:inline-block;margin-right:0.5rem;"></div> Uploading attachments...';

    const taskId = 'task_' + Date.now();
    const resources = [...(plan.resources || [])];

    try {
      // Upload attached files to Firebase Storage if present
      if (this.selectedAssignmentFile) {
        const file = this.selectedAssignmentFile;
        const downloadUrl = await window.StorageManager.uploadTaskAttachment(taskId, file, file.name);
        
        resources.push({
          title: `Attached: ${file.name}`,
          type: 'tool',
          description: 'Original uploaded assignment sheet/screenshot document.',
          url: downloadUrl
        });
      }

      this.cachedDigest = null;
      window.StorageManager.addTask({
        id: taskId,
        title,
        description,
        type,
        deadline: deadline || null,
        subtasks: plan.subtasks,
        resources: resources,
        tips: plan.tips
      });

      // Trigger Google Calendar Scheduling
      this.scheduleTaskOnGoogleCalendar(taskId);

      window._pendingPlan = null;
      this.selectedAssignmentFile = null;
      document.getElementById('task-description').value = '';
      document.getElementById('task-deadline').value    = '';
      
      const filePreview = document.getElementById('file-upload-preview');
      if (filePreview) filePreview.classList.add('hidden');

      document.getElementById('plan-preview').classList.add('hidden');
      this.showScreen('dashboard');
    } catch (error) {
      console.error("Task save failed:", error);
      alert("Failed to save task: " + error.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i data-lucide="save"></i> Save Task';
      lucide.createIcons();
    }
  },

  // ── TASK DETAIL ──────────────────────────────────────────
  openTaskDetail(taskId) {
    this.activeTaskId = taskId;
    const task = window.StorageManager.getTaskById(taskId);
    if (!task) return;

    // Header
    document.getElementById('detail-title').innerText = task.title;
    const typeLabel = { assignment: 'Assignment', exam: 'Exam Prep', skill: 'Skill' }[task.type] || 'Task';
    document.getElementById('detail-type-badge').className = `task-type-badge type-${task.type}`;
    document.getElementById('detail-type-badge').innerHTML = `<i data-lucide="${{ assignment: 'file-text', exam: 'book-open', skill: 'wrench' }[task.type]}"></i> ${typeLabel}`;
    document.getElementById('detail-deadline').innerText = task.deadline ? `Due: ${this.fmtDeadline(task.deadline)}` : 'No deadline set';

    const { hoursLeft } = this.getUrgency(task);
    const hasActiveClutch = task.clutchTriage && task.clutchTriage.active;
    const isClutchReady = hasActiveClutch || (task.status !== 'completed' && task.deadline && hoursLeft !== null && hoursLeft < 24);
    const clutchBtn = document.getElementById('btn-detail-clutch');
    clutchBtn.style.display = isClutchReady ? 'inline-flex' : 'none';
    if (hasActiveClutch) {
      clutchBtn.innerHTML = '<i data-lucide="zap"></i> Resume Clutch';
      clutchBtn.classList.add('pulse-clutch');
    } else {
      clutchBtn.innerHTML = '<i data-lucide="zap"></i> Clutch';
      clutchBtn.classList.remove('pulse-clutch');
    }
    clutchBtn.onclick = () => this.openClutchMode(taskId);

    // Mark complete button
    const completeBtn = document.getElementById('btn-detail-complete');
    if (task.status === 'completed') {
      completeBtn.innerText = 'Reopen';
      completeBtn.onclick = () => {
        this.cachedDigest = null;
        window.StorageManager.updateTask(taskId, { status: 'pending' });
        this.openTaskDetail(taskId);
      };
    } else {
      completeBtn.innerHTML = '<i data-lucide="check"></i> Mark Complete';
      completeBtn.onclick = () => {
        this.cachedDigest = null;
        window.StorageManager.updateTask(taskId, { status: 'completed' });
        this.showScreen('dashboard');
      };
    }

    // Subtasks
    this.renderSubtasks(task);

    // Resources
    const resCont = document.getElementById('detail-resources');
    if (task.resources?.length > 0) {
      resCont.innerHTML = task.resources.map(r => `
        <div class="resource-chip">
          <i data-lucide="${r.type === 'video' ? 'youtube' : r.type === 'tool' ? 'tool' : 'link'}"></i>
          <span><strong>${this.esc(r.title)}</strong> — ${this.esc(r.description)}</span>
        </div>`).join('');
    } else {
      resCont.innerHTML = '<p class="text-muted">No resources yet. Generate a plan to get suggestions.</p>';
    }

    // Tips
    const tipCont = document.getElementById('detail-tips');
    if (task.tips?.length > 0) {
      tipCont.innerHTML = `<ul class="tips-list">${task.tips.map(t => `<li>${this.esc(t)}</li>`).join('')}</ul>`;
    } else {
      tipCont.innerHTML = '';
    }

    // Chat
    this.renderChat(task);

    // Focus timer button
    document.getElementById('btn-detail-focus').onclick = () => {
      this.timerTaskId = taskId;
      this.launchFocusTimer(25, task);
    };

    this.showScreen('task-detail');
    lucide.createIcons();
  },

  renderSubtasks(task) {
    const container = document.getElementById('detail-subtasks');
    if (!task.subtasks?.length) {
      container.innerHTML = '<p class="text-muted">No subtasks yet. Plan was generated without subtasks.</p>';
      return;
    }
    const total = task.subtasks.length;
    const done  = task.subtasks.filter(s => s.done).length;
    const pct   = Math.round((done / total) * 100);

    container.innerHTML = `
      <div class="subtask-progress-header">
        <span>${done}/${total} completed</span>
        <span>${pct}%</span>
      </div>
      <div class="progress-bar-track" style="margin-bottom:1.5rem;">
        <div class="progress-bar-fill" style="width:${pct}%"></div>
      </div>
      ${task.subtasks.map(s => `
        <label class="subtask-item ${s.done ? 'done' : ''}" data-id="${s.id}">
          <input type="checkbox" class="subtask-check" data-subtask-id="${s.id}" ${s.done ? 'checked' : ''}>
          <div class="subtask-text">
            <span class="subtask-title">${this.esc(s.title)}</span>
            <span class="subtask-desc">${this.esc(s.description)}</span>
          </div>
          <span class="breakdown-time">${s.estimatedMinutes}m</span>
        </label>`).join('')}`;

    // Bind checkbox events
    container.querySelectorAll('.subtask-check').forEach(chk => {
      chk.addEventListener('change', () => {
        window.StorageManager.toggleSubtask(task.id, chk.dataset.subtaskId);
        this.renderSubtasks(window.StorageManager.getTaskById(task.id));
        // Update progress bar on dashboard card next time
      });
    });
  },

  renderChat(task) {
    const msgs = task.chatHistory || [];
    const chatLog = document.getElementById('chat-log');
    
    if (msgs.length === 0) {
      chatLog.innerHTML = `
        <div class="chat-empty">
          <p>Ask your AI Coach a question about this task. It won't do your work — but it will guide you.</p>
          <div class="chat-suggestions" style="margin-top: 1rem; display: flex; flex-direction: column; gap: 0.5rem; text-align: left; width: 100%;">
            <button class="btn btn-secondary btn-sm chip-btn" style="text-align: left; justify-content: flex-start; width: 100%;" data-query="How do I get started on the first subtask?">🚀 How do I start?</button>
            <button class="btn btn-secondary btn-sm chip-btn" style="text-align: left; justify-content: flex-start; width: 100%;" data-query="Can you suggest some reference links, online tools, or learning resources for this task?">📚 Suggest resources</button>
            <button class="btn btn-secondary btn-sm chip-btn" style="text-align: left; justify-content: flex-start; width: 100%;" data-query="Help me break down the first subtask into 5-minute actionable steps.">🔍 Break down step 1</button>
          </div>
        </div>
      `;
      // Bind click handlers to suggestion chips
      chatLog.querySelectorAll('.chip-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const query = btn.getAttribute('data-query');
          const input = document.getElementById('chat-input');
          if (input) {
            input.value = query;
            this.sendChatMessage();
          }
        });
      });
    } else {
      chatLog.innerHTML = msgs.map(m => `
        <div class="chat-msg ${m.role}">
          <div class="chat-bubble">${this.esc(m.content)}</div>
        </div>`).join('');
    }
    
    chatLog.scrollTop = chatLog.scrollHeight;

    // Setup send button (re-bind to avoid duplicates)
    const sendBtn = document.getElementById('btn-chat-send');
    const input   = document.getElementById('chat-input');
    const newSend = sendBtn.cloneNode(true);
    sendBtn.parentNode.replaceChild(newSend, sendBtn);

    newSend.addEventListener('click', () => this.sendChatMessage());
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.sendChatMessage(); } });
  },

  async sendChatMessage() {
    const input = document.getElementById('chat-input');
    const question = input.value.trim();
    if (!question) return;

    const task = window.StorageManager.getTaskById(this.activeTaskId);
    if (!task) return;

    input.value = '';
    input.disabled = true;
    document.getElementById('btn-chat-send').disabled = true;

    window.StorageManager.addChatMessage(this.activeTaskId, 'user', question);
    this.renderChat(window.StorageManager.getTaskById(this.activeTaskId));

    // Typing indicator
    const chatLog = document.getElementById('chat-log');
    const typing = document.createElement('div');
    typing.className = 'chat-msg assistant typing-indicator';
    typing.innerHTML = '<div class="chat-bubble"><span></span><span></span><span></span></div>';
    chatLog.appendChild(typing);
    chatLog.scrollTop = chatLog.scrollHeight;

    try {
      const reply = await window.Agents.runCoachAgent(
        task.title, task.type, task.subtasks || [], question
      );
      typing.remove();
      window.StorageManager.addChatMessage(this.activeTaskId, 'assistant', reply);
      this.renderChat(window.StorageManager.getTaskById(this.activeTaskId));
    } catch (err) {
      typing.remove();
      window.StorageManager.addChatMessage(this.activeTaskId, 'assistant', `Sorry, I couldn't reach the AI right now. (${err.message})`);
      this.renderChat(window.StorageManager.getTaskById(this.activeTaskId));
    } finally {
      input.disabled = false;
      document.getElementById('btn-chat-send').disabled = false;
      input.focus();
    }
  },

  // ── CLUTCH MODE ──────────────────────────────────────────
  async openClutchMode(taskId) {
    this.activeTaskId = taskId;
    const task = window.StorageManager.getTaskById(taskId);
    if (!task) return;

    this.showScreen('clutch-mode');

    document.getElementById('clutch-task-title').innerText = task.title;
    const { hoursLeft } = this.getUrgency(task);
    document.getElementById('clutch-time-left').innerText = hoursLeft !== null
      ? `${hoursLeft.toFixed(1)} hours remaining`
      : 'No deadline set';

    const content = document.getElementById('clutch-content');

    // If task already carries an active, incomplete clutch plan, render it immediately
    if (task.clutchTriage && task.clutchTriage.active) {
      this.renderClutchTriageHTML(task, task.clutchTriage);
      return;
    }

    content.innerHTML = `<div class="center-loader"><div class="loader"></div><h3>Analyzing your situation...</h3></div>`;

    try {
      const triage = await window.Agents.runClutchTriageAgent(
        task.title, task.type, task.description,
        hoursLeft ?? 24, task.subtasks || []
      );

      const clutchTriage = {
        active: true,
        currentStepIndex: 0,
        summary: triage.summary,
        urgencyLevel: triage.urgencyLevel,
        mindset: triage.mindset,
        steps: triage.priorityActions || [],
        skipThese: triage.skipThese || []
      };

      // Save to Firestore and LocalStorage
      window.StorageManager.updateTask(taskId, { clutchTriage });
      this.renderClutchTriageHTML(task, clutchTriage);

    } catch (err) {
      content.innerHTML = `<p class="error-text">Failed to run triage: ${err.message}</p>
        <button class="btn btn-secondary" data-target="dashboard">Back</button>`;
    }
  },

  renderClutchTriageHTML(task, clutchTriage) {
    const content = document.getElementById('clutch-content');
    const index = clutchTriage.currentStepIndex || 0;
    const steps = clutchTriage.steps || [];
    const currentStep = steps[index];

    content.innerHTML = `
      <div class="clutch-summary-card urgency-${clutchTriage.urgencyLevel}">
        <p class="clutch-summary-text">${this.esc(clutchTriage.summary)}</p>
      </div>

      <div style="margin-bottom: 1.5rem; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 0.75rem;">
        <h3 class="section-mini-title" style="margin:0;">Priority Actions Checklist</h3>
        <span class="badge badge-sm" style="background: var(--surface-2); color: var(--txt-2); border: 1px solid var(--border-light)">
          Step ${index + 1} of ${steps.length}
        </span>
      </div>

      <div class="clutch-actions-list">
        ${steps.map((a, i) => {
          const isDone = i < index;
          const isActive = i === index;
          const statusClass = isDone ? 'completed-step' : isActive ? 'active-step' : 'pending-step';
          const icon = isDone ? 'check-circle' : isActive ? 'play-circle' : 'circle';
          
          return `
            <div class="clutch-action-item ${statusClass}" style="opacity: ${isDone ? 0.5 : 1}; border: 1px solid ${isActive ? 'var(--accent)' : 'var(--border)'}; padding: 1rem; border-radius: var(--rad-md); margin-bottom: 0.75rem; display: flex; align-items: flex-start; gap: 0.75rem;">
              <i data-lucide="${icon}" style="color: ${isActive ? 'var(--accent)' : isDone ? 'var(--success)' : 'var(--txt-3)'}; flex-shrink:0; margin-top:0.15rem;"></i>
              <div class="clutch-action-body" style="flex:1;">
                <strong style="${isDone ? 'text-decoration: line-through;' : ''}">${this.esc(a.action)}</strong>
                <p style="margin: 0.25rem 0 0 0; font-size: 0.85rem; color: var(--txt-2);">${this.esc(a.why)}</p>
              </div>
              <span class="breakdown-time" style="background: var(--surface-2); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;">${a.timeMinutes}m</span>
            </div>`;
        }).join('')}
      </div>

      ${clutchTriage.skipThese?.length ? `
        <h3 class="section-mini-title">Skip or Deprioritize</h3>
        <ul class="skip-list">
          ${clutchTriage.skipThese.map(s => `<li>${this.esc(s)}</li>`).join('')}
        </ul>` : ''}

      <div class="mindset-card">
        <i data-lucide="flame"></i>
        <p>${this.esc(clutchTriage.mindset)}</p>
      </div>

      <div class="clutch-cta-row">
        <button class="btn btn-secondary" data-target="task-detail" id="btn-clutch-back">Back to Task</button>
        ${currentStep ? `
          <button class="btn btn-accent" id="btn-clutch-start-focus">
            <i data-lucide="play"></i> Start Step ${index + 1}: ${this.esc(currentStep.action.slice(0, 20))}${currentStep.action.length > 20 ? '…' : ''}
          </button>
        ` : `
          <button class="btn btn-success" id="btn-clutch-finish-all">
            <i data-lucide="check-circle"></i> Finish Clutch Mode
          </button>
        `}
      </div>`;

    document.getElementById('btn-clutch-back').addEventListener('click', () => this.openTaskDetail(task.id));

    if (currentStep) {
      document.getElementById('btn-clutch-start-focus').addEventListener('click', () => {
        this.timerTaskId = task.id;
        const customStep = {
          title: currentStep.action,
          description: currentStep.why || currentStep.description || '',
          isClutch: true,
          stepIndex: index
        };
        this.launchFocusTimer(currentStep.timeMinutes, task, customStep);
      });
    } else {
      document.getElementById('btn-clutch-finish-all')?.addEventListener('click', () => {
        // Complete the clutch triage
        window.StorageManager.updateTask(task.id, {
          clutchTriage: { ...clutchTriage, active: false }
        });
        this.showScreen('celebration');
        document.getElementById('celebration-task-title').innerText = task.title;
        document.getElementById('celebration-duration').innerText   = "Emergency Triage Completed!";
        this.launchConfetti();
      });
    }

    lucide.createIcons();
  },

  // ── FOCUS TIMER ──────────────────────────────────────────
  setupFocusTimer() {
    document.getElementById('btn-timer-pause')?.addEventListener('click', () => {
      const btn = document.getElementById('btn-timer-pause');
      if (window.FocusTimer.isPaused) {
        window.FocusTimer.resume();
        btn.innerHTML = '<i data-lucide="pause"></i> Pause';
      } else {
        window.FocusTimer.pause();
        btn.innerHTML = '<i data-lucide="play"></i> Resume';
      }
      lucide.createIcons();
    });

    document.getElementById('btn-timer-stop')?.addEventListener('click', () => {
      if (confirm('End this focus session?')) {
        const step = this.activeTimerCustomStep;
        const taskId = this.timerTaskId;
        window.FocusTimer.stop();

        if (step && step.isClutch && taskId) {
          const task = window.StorageManager.getTaskById(taskId);
          if (task && task.clutchTriage && task.clutchTriage.active) {
            if (confirm('Would you like to mark this Clutch step as completed?')) {
              const nextIndex = (task.clutchTriage.currentStepIndex || 0) + 1;
              const hasMore = nextIndex < task.clutchTriage.steps.length;
              
              window.StorageManager.updateTask(taskId, {
                clutchTriage: {
                  ...task.clutchTriage,
                  currentStepIndex: nextIndex,
                  active: hasMore
                }
              });
              this.cachedDigest = null; // Update digest state

              if (hasMore) {
                this.openClutchMode(taskId);
                return;
              }
            } else {
              // Exit back to Clutch screen without marking step complete
              this.openClutchMode(taskId);
              return;
            }
          }
        }

        this.showScreen('dashboard');
      }
    });

    // Check-in mood buttons
    document.querySelectorAll('.checkin-option').forEach(btn => {
      btn.addEventListener('click', async () => {
        const mood = btn.getAttribute('data-mood');
        const resp = document.getElementById('checkin-agent-response');
        const opts = document.getElementById('checkin-options-container');
        opts.classList.add('hidden');
        resp.innerHTML = '<div class="loader"></div> Getting coaching tip...';
        try {
          const task = window.StorageManager.getTaskById(this.timerTaskId);
          const reply = await window.Agents.runCheckInAgent(
            task?.title || 'your task',
            Math.floor((window.FocusTimer.durationSeconds - window.FocusTimer.timeRemaining) / 60),
            Math.floor(window.FocusTimer.durationSeconds / 60),
            mood
          );
          resp.innerHTML = `<p class="agent-speech">${this.esc(reply)}</p>
            <button class="btn btn-primary" id="btn-checkin-cont">Keep Going</button>`;
          document.getElementById('btn-checkin-cont').onclick = () => {
            document.getElementById('checkin-overlay').classList.add('hidden');
            window.FocusTimer.resume();
          };
        } catch {
          resp.innerHTML = `<p class="agent-speech">You've got this — keep pushing!</p>
            <button class="btn btn-primary" id="btn-checkin-cont2">Keep Going</button>`;
          document.getElementById('btn-checkin-cont2').onclick = () => {
            document.getElementById('checkin-overlay').classList.add('hidden');
            window.FocusTimer.resume();
          };
        }
      });
    });
  },

  launchFocusTimer(durationMinutes, task, customStep = null) {
    this.showScreen('focus-timer');
    this.activeTimerCustomStep = customStep;
    document.getElementById('timer-task-title').innerText = task.title;
    
    const stepTitleEl = document.getElementById('timer-micro-step');
    const stepDescEl = document.getElementById('timer-micro-desc');

    if (customStep) {
      stepTitleEl.innerText = customStep.title;
      if (stepDescEl) {
        stepDescEl.innerText = customStep.description || '';
        stepDescEl.style.borderLeftColor = customStep.description ? 'var(--accent)' : 'transparent';
      }
    } else {
      const pendingSubtask = task.subtasks?.find(s => !s.done);
      if (pendingSubtask) {
        stepTitleEl.innerText = pendingSubtask.title;
        if (stepDescEl) {
          stepDescEl.innerText = pendingSubtask.description || '';
          stepDescEl.style.borderLeftColor = pendingSubtask.description ? 'var(--border-light)' : 'transparent';
        }
      } else {
        stepTitleEl.innerText = 'Work on your task consistently';
        if (stepDescEl) {
          stepDescEl.innerText = '';
          stepDescEl.style.borderLeftColor = 'transparent';
        }
      }
    }

    // SVG ring setup
    const circle = document.getElementById('progress-ring-circle');
    let circumference = 0;
    if (circle) {
      const r = circle.r.baseVal.value;
      circumference = r * 2 * Math.PI;
      circle.style.strokeDasharray = `${circumference} ${circumference}`;
      circle.style.strokeDashoffset = circumference;
    }

    document.getElementById('btn-timer-pause').innerHTML = '<i data-lucide="pause"></i> Pause';
    lucide.createIcons();

    window.FocusTimer.start(durationMinutes, task.id, task.title, null, {
      onTick: (remaining, pct) => {
        document.getElementById('timer-display').innerText = window.FocusTimer.formatTime(remaining);
        if (circle) circle.style.strokeDashoffset = circumference - (pct / 100) * circumference;
      },
      onCheckIn: (elapsed) => {
        window.FocusTimer.pause();
        const overlay = document.getElementById('checkin-overlay');
        document.getElementById('checkin-options-container').classList.remove('hidden');
        document.getElementById('checkin-agent-response').innerHTML = '';
        overlay.classList.remove('hidden');
      },
      onComplete: (summary) => {
        window.StorageManager.saveSession(summary);

        const currentTask = window.StorageManager.getTaskById(task.id);
        if (customStep && customStep.isClutch && currentTask && currentTask.clutchTriage) {
          const nextIndex = (currentTask.clutchTriage.currentStepIndex || 0) + 1;
          const stepsCount = currentTask.clutchTriage.steps?.length || 0;
          const hasMore = nextIndex < stepsCount;

          const updatedTriage = {
            ...currentTask.clutchTriage,
            currentStepIndex: nextIndex,
            active: hasMore
          };

          window.StorageManager.updateTask(task.id, { clutchTriage: updatedTriage });
          this.cachedDigest = null; // Clear cached digest to update dashboard state

          if (hasMore) {
            // Trigger next step prompt screen by loading clutch mode again
            this.openClutchMode(task.id);
            return;
          }
        }

        // Standard completion or clutch final completion
        this.showScreen('celebration');
        document.getElementById('celebration-task-title').innerText = summary.taskTitle;
        document.getElementById('celebration-duration').innerText   = `${summary.durationMinutes} min`;
        this.launchConfetti();
      }
    });
  },

  // ── CELEBRATION ──────────────────────────────────────────
  setupCelebration() {
    document.getElementById('btn-celebration-close')?.addEventListener('click', () => this.showScreen('dashboard'));
  },

  launchConfetti() {
    const container = document.getElementById('confetti-container');
    if (!container) return;
    container.innerHTML = '';
    const colors = ['#7C3AED', '#F59E0B', '#EF4444', '#10B981', '#3B82F6'];
    for (let i = 0; i < 60; i++) {
      const c = document.createElement('div');
      c.className = 'confetti-piece';
      c.style.cssText = `background:${colors[i % colors.length]};left:${Math.random()*100}vw;animation-delay:${Math.random()*2}s;transform:rotate(${Math.random()*360}deg)`;
      container.appendChild(c);
    }
  },

  scheduleTaskOnGoogleCalendar(taskId) {
    const token = window.StorageManager.getGoogleToken();
    if (!token) {
      console.warn("Google OAuth Calendar token not found. Calendar sync skipped.");
      return;
    }

    const task = window.StorageManager.getTaskById(taskId);
    if (!task) return;

    const p = window.StorageManager.getProfile();
    const routine = p.routine || { sleep: { start: '23:00', end: '07:00' }, classes: { start: '09:00', end: '16:00' } };

    // Parse routine values into minutes of the day (0 to 1440)
    const timeToMinutes = (tStr) => {
      if (!tStr) return 0;
      const parts = tStr.split(':');
      const h = Number(parts[0] || 0);
      const m = Number(parts[1] || 0);
      return h * 60 + m;
    };

    const sleepStart = timeToMinutes(routine.sleep?.start || '23:00');
    const sleepEnd   = timeToMinutes(routine.sleep?.end || '07:00');
    const classStart = timeToMinutes(routine.classes?.start || '09:00');
    const classEnd   = timeToMinutes(routine.classes?.end || '16:00');

    // Helper to check if a specific block of minutes overlaps with constraints
    const getConflictOffset = (date, durationMins) => {
      const minutesSinceMidnight = date.getHours() * 60 + date.getMinutes();
      const endMins = minutesSinceMidnight + durationMins;

      // 1. Check sleep hours
      if (sleepStart > sleepEnd) {
        // Sleep spans overnight (e.g. 11 PM to 7 AM)
        if (minutesSinceMidnight >= sleepStart || minutesSinceMidnight < sleepEnd ||
            endMins >= sleepStart || endMins < sleepEnd) {
          // Push to next morning 8:00 AM
          const nextMorning = new Date(date);
          if (minutesSinceMidnight >= sleepStart) {
            nextMorning.setDate(nextMorning.getDate() + 1);
          }
          nextMorning.setHours(8, 0, 0, 0);
          return nextMorning.getTime() - date.getTime();
        }
      } else {
        // Sleep is same-day
        if ((minutesSinceMidnight >= sleepStart && minutesSinceMidnight < sleepEnd) ||
            (endMins >= sleepStart && endMins < sleepEnd)) {
          const wakeTime = new Date(date);
          const parts = (routine.sleep?.end || '07:00').split(':');
          const wh = Number(parts[0] || 7);
          wakeTime.setHours(wh + 1, 0, 0, 0);
          return wakeTime.getTime() - date.getTime();
        }
      }

      // 2. Check class hours
      if ((minutesSinceMidnight >= classStart && minutesSinceMidnight < classEnd) ||
          (endMins >= classStart && endMins < classEnd)) {
        // Push to end of class day (e.g. 4:15 PM)
        const postClass = new Date(date);
        const parts = (routine.classes?.end || '16:00').split(':');
        const ch = Number(parts[0] || 16);
        const cm = Number(parts[1] || 0);
        postClass.setHours(ch, cm + 15, 0, 0);
        return postClass.getTime() - date.getTime();
      }

      return 0; // No conflict!
    };

    // Calculate workload distribution days bounds
    const itemsToSchedule = task.subtasks && task.subtasks.length > 0
      ? task.subtasks
      : [{ title: task.title, description: task.description || 'Personal task study block', estimatedMinutes: 30 }];

    let daysDiff = 3; // Default learning window if no deadline
    if (task.deadline) {
      const diffMs = new Date(task.deadline) - Date.now();
      daysDiff = Math.max(1, Math.floor(diffMs / (24 * 60 * 60 * 1000)));
    }

    const subtasksPerDay = Math.ceil(itemsToSchedule.length / daysDiff);
    const dailyCursors = {};

    // If task has a critical deadline, mark it
    const urgency = this.getUrgency(task);
    const isCritical = urgency.hoursLeft !== null && urgency.hoursLeft < 24;

    // Schedule sequentially across days
    (async () => {
      for (let idx = 0; idx < itemsToSchedule.length; idx++) {
        const item = itemsToSchedule[idx];
        const duration = item.estimatedMinutes || 45;
        const dayOffset = Math.floor(idx / subtasksPerDay);

        // Initialize daily cursor for this specific day offset if not set
        if (!dailyCursors[dayOffset]) {
          if (dayOffset === 0) {
            dailyCursors[dayOffset] = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now
          } else {
            const targetDate = new Date();
            targetDate.setDate(targetDate.getDate() + dayOffset);
            targetDate.setHours(10, 0, 0, 0); // Start at 10:00 AM on future days
            dailyCursors[dayOffset] = targetDate;
          }
        }

        let cursor = dailyCursors[dayOffset];
        
        // Find next conflict-free slot on this day
        let conflictOffset = getConflictOffset(cursor, duration);
        while (conflictOffset > 0) {
          cursor = new Date(cursor.getTime() + conflictOffset);
          conflictOffset = getConflictOffset(cursor, duration);
        }

        const startIso = cursor.toISOString();
        const endIso = new Date(cursor.getTime() + duration * 60 * 1000).toISOString();

        const summary = isCritical ? `🚨 [CRITICAL] CLUTCH: ${item.title}` : `CLUTCH: ${item.title}`;
        const descriptionText = `Subtask study block generated by CLUTCH for task: ${task.title}.\nAction: ${item.description || ''}`;

        const event = {
          summary,
          description: descriptionText,
          start: { dateTime: startIso, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
          end: { dateTime: endIso, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
          reminders: { useDefault: true }
        };

        if (isCritical) {
          event.colorId = "11"; // Red tomato in Google Calendar
        }

        try {
          const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(event)
          });
          if (!res.ok) {
            const errText = await res.text();
            if (res.status === 401) {
              console.warn('Google Calendar token expired. Please sign out and sign back in to re-authorize calendar access.');
              // Stop scheduling — token is invalid for all subsequent calls too
              return;
            }
            console.error("Google Calendar event creation failed:", errText);
          }
        } catch (err) {
          console.error("Failed to post event to Google Calendar API:", err);
        }

        // Save progress cursor for next subtask scheduled on the same day (add 15 mins break)
        dailyCursors[dayOffset] = new Date(cursor.getTime() + (duration + 15) * 60 * 1000);
      }
    })();
  },

  // ── Helpers ──────────────────────────────────────────────
  getUrgency(task) {
    if (!task.deadline || task.status === 'completed')
      return { label: 'No deadline', cls: 'urgency-safe', hoursLeft: null };

    const diff = new Date(task.deadline) - new Date();
    const h = diff / 36e5;

    if (h < 0)   return { label: 'Overdue!',    cls: 'urgency-overdue',  hoursLeft: h };
    if (h < 6)   return { label: 'Critical!',   cls: 'urgency-critical', hoursLeft: h };
    if (h < 24)  return { label: 'Due Today',   cls: 'urgency-urgent',   hoursLeft: h };
    if (h < 72)  return { label: `${Math.floor(h/24)}d left`, cls: 'urgency-warning', hoursLeft: h };
    return { label: `${Math.floor(h/24)}d left`, cls: 'urgency-safe', hoursLeft: h };
  },

  fmtDeadline(d) {
    return new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  },

  esc(str = '') {
    return String(str).replace(/[&<>'"]/g, t => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[t]));
  }
};

window.App = App;
