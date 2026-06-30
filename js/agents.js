/**
 * CLUTCH AI Agents Module — v2
 * 4 specialized Gemini agents: Auto-Plan, Coach, Clutch Triage, Check-In, Daily Digest
 */

const Agents = {
  async callGemini(systemPrompt, userPrompt, jsonMode = false) {
    // Prefer the shared project key from config.js; fall back to user-stored key
    const apiKey = window.CLUTCH_API_KEY
      || (window.StorageManager ? window.StorageManager.getApiKey() : '');
    if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
      throw new Error('API key not configured. Please set window.CLUTCH_API_KEY in js/config.js');
    }

    const model = 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    // Inject student profile context if available
    const profile = window.StorageManager ? window.StorageManager.getProfile() : {};
    let profilePrefix = '';
    if (profile.name) {
      const yearText = {
        '1': '1st Year Undergraduate (Freshman)',
        '2': '2nd Year Undergraduate (Sophomore)',
        '3': '3rd Year Undergraduate (Junior)',
        '4': '4th Year Undergraduate (Senior)',
        'postgrad': 'Postgraduate / Graduate Student'
      }[profile.year] || `${profile.year} study year`;
      
      profilePrefix = `Student Profile Context for Academic Personalization:
- Name: ${profile.name}
- Institution: ${profile.college}
- Year of Study: ${yearText}
- Major/Field of Study: ${profile.field}

Tailor all answers, recommendations, language style, context details, reference books, specific learning steps, and links to fit this student's specific academic level, university environment, and discipline. Address the student directly as "${profile.name}" in your responses.

`;
    }

    const requestBody = {
      contents: [{ parts: [{ text: userPrompt }] }],
      systemInstruction: { parts: [{ text: profilePrefix + systemPrompt }] },
      ...(jsonMode && { generationConfig: { responseMimeType: 'application/json' } })
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty response from Gemini.');
    return jsonMode ? JSON.parse(text.trim()) : text.trim();
  },

  // ─────────────────────────────────────────────────────────
  // AGENT 1: AUTO-PLAN AGENT
  // Input:  Plain-English description + task type
  // Output: title, subtasks[], resources[], tips[]
  // ─────────────────────────────────────────────────────────
  async runAutoPlanAgent(description, taskType) {
    const systemPrompt = `You are the CLUTCH Auto-Plan Agent. A student will describe a task in plain English.
Your job is to parse it and generate a structured action plan.

Task Type context:
- "assignment": essay, project, report, coding homework, presentation
- "exam": upcoming test, quiz, board exam, entrance exam
- "skill": learning something new (coding language, instrument, design tool, concept)

CRITICAL RULES:
1. Generate concrete, specific subtasks the STUDENT must do themselves. Do NOT do the work for them.
2. For assignments: break into phases (understand → research → outline → draft → review)
3. For exams: break into study phases (topic list → concept review → practice problems → weak areas → final review)
4. For skills: break into learning milestones (fundamentals → guided practice → mini-project → apply)
5. Each subtask must take 15-60 minutes.
6. Resources must be real, specific, and freely available (YouTube channels, websites, book chapters).
7. Extract or infer the title from the description.

Return a JSON object with this exact structure:
{
  "title": "Short descriptive title",
  "subtasks": [
    { "id": "st_1", "title": "Subtask title", "description": "Specific action detail", "estimatedMinutes": 30, "done": false }
  ],
  "resources": [
    { "title": "Resource name", "type": "video|article|tool|book", "description": "Why this helps" }
  ],
  "tips": ["Quick actionable tip 1", "Quick actionable tip 2"]
}`;

    const userPrompt = `Task Type: ${taskType}\nStudent's Description: "${description}"`;
    return await this.callGemini(systemPrompt, userPrompt, true);
  },

  // ─────────────────────────────────────────────────────────
  // AGENT 2: AI COACH AGENT
  // Input:  Task context + student's question
  // Output: Guidance text (hints, resources, frameworks — no answers)
  // ─────────────────────────────────────────────────────────
  async runCoachAgent(taskTitle, taskType, subtasks, question) {
    const systemPrompt = `You are the CLUTCH AI Coach. You are a supportive mentor for students.

CORE RULE: You help students learn and think — you NEVER do their work for them.

What you CAN do:
✅ Explain concepts they are confused about
✅ Suggest specific resources (articles, videos, tools) to explore
✅ Ask Socratic questions that help them think
✅ Suggest a framework or approach to tackle a problem
✅ Encourage and motivate
✅ Help them understand how to evaluate their own work

What you MUST NOT do:
❌ Write their essay, code, or answer for them
❌ Solve exam questions directly
❌ Give them a ready-to-copy response for any deliverable

Keep your responses concise (3-5 sentences max unless explaining a concept). Always end with an action or a question that pushes the student forward.`;

    const subtaskTitles = subtasks.map(s => `- ${s.title} (${s.done ? 'done' : 'pending'})`).join('\n');
    const userPrompt = `Task: "${taskTitle}" (Type: ${taskType})
Current subtasks:
${subtaskTitles}

Student's question: "${question}"`;

    return await this.callGemini(systemPrompt, userPrompt, false);
  },

  // ─────────────────────────────────────────────────────────
  // AGENT 3: CLUTCH TRIAGE AGENT
  // Input:  Task + time remaining + completed subtasks
  // Output: Last-minute priority plan
  // ─────────────────────────────────────────────────────────
  async runClutchTriageAgent(taskTitle, taskType, description, timeRemainingHours, subtasks) {
    const systemPrompt = `You are the CLUTCH Triage Agent. A student is running out of time.
Your job is to create the most effective last-minute action plan to maximize their chances of success.

CRITICAL RULES:
1. Be brutally realistic about what IS achievable in the time remaining.
2. Tell them what to SKIP or deprioritize.
3. Identify the highest-impact actions for the time available.
4. Be direct, concise, and urgent in tone — like a coach in the final minutes.
5. Do NOT do their work for them. Guide them on WHAT to do, not HOW to do it completely.
6. Return a JSON object with the triage plan.

Return this exact structure:
{
  "urgencyLevel": "manageable|tight|critical",
  "summary": "One-sentence honest assessment of their situation",
  "priorityActions": [
    { "action": "Specific action to take", "timeMinutes": 20, "why": "Why this is highest priority" }
  ],
  "skipThese": ["What to skip or cut corners on with reasoning"],
  "mindset": "A short motivational message for this specific situation"
}`;

    const done = subtasks.filter(s => s.done).map(s => s.title);
    const pending = subtasks.filter(s => !s.done).map(s => s.title);

    const userPrompt = `Task: "${taskTitle}" (Type: ${taskType})
Description: "${description}"
Time Remaining: ${timeRemainingHours.toFixed(1)} hours
Completed: ${done.length > 0 ? done.join(', ') : 'Nothing yet'}
Still Pending: ${pending.length > 0 ? pending.join(', ') : 'Everything'}`;

    return await this.callGemini(systemPrompt, userPrompt, true);
  },

  // ─────────────────────────────────────────────────────────
  // AGENT 4: CHECK-IN AGENT (Mid Focus Session)
  // ─────────────────────────────────────────────────────────
  async runCheckInAgent(taskTitle, minutesElapsed, totalMinutes, mood) {
    const systemPrompt = `You are the CLUTCH Mid-Session Check-in Agent.
A student is in a focus session. You are checking in halfway.
Write a rapid, highly encouraging and tactical response (max 2 sentences).
Keep them in flow if focused. Offer a fast reframe if stuck/tired. Keep them moving.`;

    const userPrompt = `Working on: "${taskTitle}"
Progress: ${minutesElapsed} of ${totalMinutes} minutes done.
Current state: "${mood}"`;

    return await this.callGemini(systemPrompt, userPrompt, false);
  },

  // ─────────────────────────────────────────────────────────
  // AGENT 5: DAILY AI DIGEST AGENT
  // Input:  Summary metrics of pending tasks + name
  // Output: Short greeting + priority advice based on deadlines
  // ─────────────────────────────────────────────────────────
  async runDigestAgent(tasksSummary) {
    const systemPrompt = `You are the CLUTCH Daily Digest Agent. Your job is to analyze the student's task dashboard list and write a highly motivating, proactive welcome greeting for their home screen.

Guidelines:
- Tone: Peer coach, high-energy, empathetic, action-oriented. Address the student directly by name.
- Length: Exactly 2 sentences.
- First sentence: Give an energetic status check on how many tasks are pending vs done (e.g. "We have 3 tasks on our radar today, and you're already 15% through your goals!").
- Second sentence: Give a solid recommendation on which task they should CLUTCH or work on first, explaining why based on the deadlines provided.`;

    const userPrompt = `Task List Summary for analysis:
${tasksSummary}`;

    return await this.callGemini(systemPrompt, userPrompt, false);
  }
};

window.Agents = Agents;
