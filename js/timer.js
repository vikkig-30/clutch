/**
 * CLUTCH Focus Timer Module
 * Handles session timer, pause/resume state, countdown ticks, and triggering mid-session check-ins.
 */

const FocusTimer = {
  durationSeconds: 0,
  timeRemaining: 0,
  intervalId: null,
  isPaused: false,
  checkInTriggered: false,
  
  taskId: null,
  taskTitle: '',
  diagnosis: null,
  
  callbacks: {
    onTick: null,     // function(timeRemaining, percentComplete)
    onComplete: null, // function(summaryData)
    onCheckIn: null   // function(timeElapsedMinutes)
  },

  start(durationMinutes, taskId, taskTitle, diagnosis, callbacks) {
    this.stop(); // Clear any existing timer
    
    this.durationSeconds = durationMinutes * 60;
    this.timeRemaining = this.durationSeconds;
    this.isPaused = false;
    this.checkInTriggered = false;
    
    this.taskId = taskId;
    this.taskTitle = taskTitle;
    this.diagnosis = diagnosis;
    
    this.callbacks = { ...this.callbacks, ...callbacks };

    this.tick(); // Initial tick update
    this.intervalId = setInterval(() => this.tick(), 1000);
  },

  pause() {
    if (this.intervalId && !this.isPaused) {
      this.isPaused = true;
      clearInterval(this.intervalId);
      this.intervalId = null;
      if (this.callbacks.onTick) {
        this.callbacks.onTick(this.timeRemaining, this.getPercentComplete(), true);
      }
    }
  },

  resume() {
    if (this.isPaused && !this.intervalId) {
      this.isPaused = false;
      this.tick(); // Run immediately on resume
      this.intervalId = setInterval(() => this.tick(), 1000);
    }
  },

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isPaused = false;
    this.timeRemaining = 0;
  },

  tick() {
    if (this.timeRemaining <= 0) {
      this.stop();
      this.completeSession();
      return;
    }

    // Check for mid-session check-in (triggered around 50% remaining)
    const timeElapsed = this.durationSeconds - this.timeRemaining;
    const percentComplete = (timeElapsed / this.durationSeconds) * 100;
    
    if (percentComplete >= 50 && !this.checkInTriggered) {
      this.checkInTriggered = true;
      if (this.callbacks.onCheckIn) {
        const elapsedMinutes = Math.floor(timeElapsed / 60);
        this.callbacks.onCheckIn(elapsedMinutes);
      }
    }

    if (this.callbacks.onTick) {
      this.callbacks.onTick(this.timeRemaining, percentComplete, false);
    }

    this.timeRemaining--;
  },

  getPercentComplete() {
    if (this.durationSeconds === 0) return 0;
    const elapsed = this.durationSeconds - this.timeRemaining;
    return (elapsed / this.durationSeconds) * 100;
  },

  completeSession() {
    const elapsedMinutes = Math.ceil(this.durationSeconds / 60);
    const sessionSummary = {
      taskId: this.taskId,
      taskTitle: this.taskTitle,
      durationMinutes: elapsedMinutes,
      procrastinationDiagnosis: this.diagnosis ? this.diagnosis.type : null
    };

    // Save session in storage
    if (window.StorageManager) {
      window.StorageManager.saveSession(sessionSummary);
    }

    if (this.callbacks.onComplete) {
      this.callbacks.onComplete(sessionSummary);
    }
  },

  formatTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const paddedMinutes = String(minutes).padStart(2, '0');
    const paddedSeconds = String(seconds).padStart(2, '0');
    return `${paddedMinutes}:${paddedSeconds}`;
  }
};

window.FocusTimer = FocusTimer;
