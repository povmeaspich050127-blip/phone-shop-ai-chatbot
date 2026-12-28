require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const {
  getSettings,
  saveSettings,
  getKnowledge,
  saveKnowledge,
  getAllHistory,
  getUserState,
  saveUserMessage,
  setUserPaused
} = require('./services/storage');
const { generateAIReply, generateAIReplyFromAudio } = require('./services/aiService');
const { sendMessage, sendTypingIndicator } = require('./services/facebookService');

const app = express();
const PORT = process.env.PORT || 3000;
const VERIFY_TOKEN = process.env.FB_VERIFY_TOKEN || 'my_secret_verify_token_123';

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, '../public')));

// --------------------------------------------------
// 1. FACEBOOK WEBHOOK VERIFICATION (GET /webhook)
// --------------------------------------------------
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('✅ Facebook Webhook verified!');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// --------------------------------------------------
// 2. FACEBOOK WEBHOOK EVENTS (POST /webhook)
// --------------------------------------------------
app.post('/webhook', async (req, res) => {
  const body = req.body;
  if (body.object !== 'page') {
    return res.sendStatus(404);
  }

  // Always return 200 OK quickly so Facebook doesn't retry
  res.status(200).send('EVENT_RECEIVED');

  for (const entry of body.entry || []) {
    for (const event of entry.messaging || []) {
      const senderId = event.sender?.id;
      const messageText = event.message?.text;

      // Ignore echoes (messages sent by the page itself)
      if (!senderId || !messageText || event.message?.is_echo) continue;

      await handleIncomingMessage(senderId, messageText);
    }
  }
});

async function handleIncomingMessage(senderId, text) {
  const settings = getSettings();
  const userState = getUserState(senderId);

  // Save incoming user message for history/context
  saveUserMessage(senderId, 'user', text);

  // Check Global AI Switch
  if (!settings.ai_enabled) {
    console.log(`[AI OFF] Ignored message from ${senderId}: ${text}`);
    return;
  }

  // Check Per-User Pause
  if (userState.paused) {
    console.log(`[User Paused] Ignored message from ${senderId}: ${text}`);
    return;
  }

  // Check auto-pause keywords (hand off to human admin)
  const lowerText = text.toLowerCase();
  const shouldPause = (settings.auto_pause_keywords || []).some((kw) =>
    lowerText.includes(kw.toLowerCase())
  );

  if (shouldPause) {
    setUserPaused(senderId, true);
    const handoffReply =
      'បាទបង! ខ្ញុំបានផ្ញើសាររបស់បងទៅឱ្យជាង/ម្ចាស់ហាងរួចរាល់ហើយ។ សូមរង់ចាំបន្តិច ម្ចាស់ហាងនឹងចូលមកតបផ្ទាល់ជូនបងភ្លាមៗបាទ។';
    await sendMessage(senderId, handoffReply);
    saveUserMessage(senderId, 'model', handoffReply);
    return;
  }

  // Generate AI reply with Context & Reasoning
  try {
    await sendTypingIndicator(senderId, true);
    const reply = text ? await generateAIReply(text, userState.messages.slice(0, -1)) : (event?.message?.attachments?.[0]?.type === 'audio' ? await generateAIReplyFromAudio(event.message.attachments[0].payload.url) : await generateAIReply('សួស្តី', []));
    await sendTypingIndicator(senderId, false);

    await sendMessage(senderId, reply);
    saveUserMessage(senderId, 'model', reply);
    console.log(`[AI Replied to ${senderId}]: ${reply}`);
  } catch (err) {
    console.error('[AI Error]:', err.message);
  }
}

// --------------------------------------------------
// 3. ADMIN DASHBOARD API (On/Off Switch & Data)
// --------------------------------------------------
app.get('/api/status', (req, res) => {
  res.json({
    settings: getSettings(),
    serverTime: new Date().toISOString()
  });
});

app.post('/api/toggle-ai', (req, res) => {
  const { enabled } = req.body;
  const current = getSettings();
  const newValue = typeof enabled === 'boolean' ? enabled : !current.ai_enabled;
  const updated = saveSettings({ ai_enabled: newValue });
  console.log(`🔄 Global AI switched to: ${updated.ai_enabled ? 'ON' : 'OFF'}`);
  res.json({ ok: true, settings: updated });
});

app.get('/api/knowledge', (req, res) => {
  res.json(getKnowledge());
});

app.post('/api/knowledge', (req, res) => {
  try {
    const saved = saveKnowledge(req.body);
    res.json({ ok: true, knowledge: saved });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.get('/api/chats', (req, res) => {
  res.json(getAllHistory());
});

app.post('/api/chats/:senderId/pause', (req, res) => {
  const { paused } = req.body;
  const updated = setUserPaused(req.params.senderId, paused);
  res.json({ ok: true, user: updated });
});

// Test Endpoint (Simulate chatting with AI in the browser without Facebook)
app.post('/api/test-chat', async (req, res) => {
  const { message, sessionId = 'test_admin_user' } = req.body;
  if (!message) return res.status(400).json({ error: 'Message is required' });

  const settings = getSettings();
  if (!settings.ai_enabled) {
    return res.json({
      reply: '[AI កំពុងបិទ (OFF)] — សូមចុចប៊ូតុង Enable AI ជាមុនសិនដើម្បីឱ្យ Bot ឆ្លើយតប។',
      ai_enabled: false
    });
  }

  try {
    const userState = getUserState(sessionId);
    saveUserMessage(sessionId, 'user', message);
    const t0 = Date.now(); const reply = await generateAIReply(message, userState.messages.slice(0, -1)); const responseTimeSec = ((Date.now() - t0) / 1000).toFixed(2);
    saveUserMessage(sessionId, 'model', reply);
    res.json({ reply, ai_enabled: true, responseTimeSec });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health Check (useful for Render / VPS monitoring)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', ai_enabled: getSettings().ai_enabled });
});


// Khmer & English TTS proxy endpoint (works smoothly on iPhone Safari & Chrome)
app.get('/api/tts', async (req, res) => {
  try {
    const text = String(req.query.text || '').trim().slice(0, 200);
    const lang = req.query.lang === 'en' ? 'en' : 'km';
    if (!text) return res.status(400).send('Missing text');

    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${lang}&client=tw-ob`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!response.ok) return res.status(502).send('TTS fetch failed');

    res.setHeader('Content-Type', 'audio/mpeg');
    const arrayBuffer = await response.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error('TTS error:', err);
    res.status(500).send('TTS error');
  }
});


// Speech-to-Text endpoint using Gemini API (works on iPhone Safari, Android & Desktop)
app.post('/api/stt', async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body || {};
    if (!audioBase64) return res.status(400).json({ error: 'Missing audio data' });

    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY is not configured' });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const body = {
      contents: [{
        parts: [
          {
            text: 'Transcribe the ENTIRE spoken audio from start to finish accurately in Khmer (or English if spoken in English). Do NOT stop early or omit the end of the sentence. Output ONLY the exact transcribed text.'
          },
          {
            inline_data: {
              mime_type: (mimeType || 'audio/webm').split(';')[0],
              data: audioBase64
            }
          }
        ]
      }]
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Gemini STT error:', errText);
      return res.status(502).json({ error: 'STT failed' });
    }

    const data = await response.json();
    const transcript = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    res.json({ text: transcript });
  } catch (err) {
    console.error('STT server error:', err);
    res.status(500).json({ error: 'STT server error' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Phone Shop AI Chatbot running on http://localhost:${PORT}`);
});
