const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '.')));

// ── GET FIREBASE CONFIG ───────────────────────────────────
app.get('/api/firebase-config', (req, res) => {
  res.json({
    apiKey: process.env.FIREBASE_API_KEY || "",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "",
    appId: process.env.FIREBASE_APP_ID || ""
  });
});

// ── POST GEMINI PROXY ──────────────────────────────────────
app.post('/api/gemini', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    return res.status(500).json({ error: "Gemini API key is not configured on the server backend." });
  }

  const { systemPrompt, userPrompt, jsonMode, fileData, fileMime } = req.body;
  if (!userPrompt) {
    return res.status(400).json({ error: "User prompt is required." });
  }

  const model = 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const parts = [{ text: userPrompt }];
  if (fileData && fileMime) {
    parts.push({
      inlineData: {
        mimeType: fileMime,
        data: fileData
      }
    });
  }

  const requestBody = {
    contents: [{ parts }],
    systemInstruction: { parts: [{ text: systemPrompt || "" }] },
    ...(jsonMode && { generationConfig: { responseMimeType: 'application/json' } })
  };

  try {
    const apiResponse = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    });

    if (!apiResponse.ok) {
      const errBody = await apiResponse.json().catch(() => ({}));
      return res.status(apiResponse.status).json({
        error: errBody.error?.message || `Gemini API returned status ${apiResponse.status}`
      });
    }

    const data = await apiResponse.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return res.status(500).json({ error: "Empty response received from Gemini API." });
    }

    let parsedResult = text.trim();
    if (jsonMode) {
      try {
        parsedResult = JSON.parse(parsedResult);
      } catch (e) {
        console.error("JSON parsing error on response:", parsedResult);
        return res.status(500).json({ error: "Failed to parse JSON response from Gemini agent." });
      }
    }

    res.json({ result: parsedResult });
  } catch (error) {
    console.error("Proxy server error:", error);
    res.status(500).json({ error: "Internal server error connecting to Gemini API." });
  }
});

// Fallback to index.html for SPA router behavior if needed
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`🚀 CLUTCH server running on: http://localhost:${PORT}`);
  console.log(`=================================================`);

  // Startup environment variable checks
  const missing = [];
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY_HERE') missing.push('GEMINI_API_KEY');
  if (!process.env.FIREBASE_API_KEY) missing.push('FIREBASE_API_KEY');
  if (!process.env.FIREBASE_PROJECT_ID) missing.push('FIREBASE_PROJECT_ID');
  if (missing.length > 0) {
    console.warn(`⚠️  WARNING: The following environment variables are not set: ${missing.join(', ')}`);
    console.warn(`   Firebase will not initialize and AI features will be disabled.`);
    console.warn(`   Set them in your .env file (local) or Cloud Run Variables (production).`);
  }
});
