const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const KNOWLEDGE_FILE = path.join(DATA_DIR, 'knowledge.json');
const HISTORY_FILE = path.join(DATA_DIR, 'chat_history.json');

function ensureFile(filePath, defaultData) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2), 'utf8');
  }
}

function readJSON(filePath, fallback) {
  try {
    ensureFile(filePath, fallback);
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err.message);
    return fallback;
  }
}

function writeJSON(filePath, data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getSettings() {
  return readJSON(SETTINGS_FILE, {
    ai_enabled: true,
    shop_name: 'ហាងលក់ និងជួសជុលទូរសព្ទ',
    auto_pause_keywords: ['ជួបជាង', 'ជួបម្ចាស់ហាង', 'តវ៉ា']
  });
}

function saveSettings(newSettings) {
  const current = getSettings();
  const updated = { ...current, ...newSettings };
  writeJSON(SETTINGS_FILE, updated);
  return updated;
}

function getKnowledge() {
  return readJSON(KNOWLEDGE_FILE, {});
}

function saveKnowledge(newKnowledge) {
  writeJSON(KNOWLEDGE_FILE, newKnowledge);
  return newKnowledge;
}

function getAllHistory() {
  return readJSON(HISTORY_FILE, { users: {} });
}

function getUserState(senderId) {
  const db = getAllHistory();
  if (!db.users[senderId]) {
    db.users[senderId] = {
      paused: false,
      messages: []
    };
  }
  return db.users[senderId];
}

function saveUserMessage(senderId, role, text) {
  const db = getAllHistory();
  if (!db.users[senderId]) {
    db.users[senderId] = { paused: false, messages: [] };
  }
  db.users[senderId].messages.push({
    role,
    text,
    timestamp: new Date().toISOString()
  });
  // Keep only the last 14 messages per user for context memory
  if (db.users[senderId].messages.length > 14) {
    db.users[senderId].messages = db.users[senderId].messages.slice(-14);
  }
  writeJSON(HISTORY_FILE, db);
}

function setUserPaused(senderId, paused) {
  const db = getAllHistory();
  if (!db.users[senderId]) {
    db.users[senderId] = { paused: false, messages: [] };
  }
  db.users[senderId].paused = Boolean(paused);
  writeJSON(HISTORY_FILE, db);
  return db.users[senderId];
}

module.exports = {
  getSettings,
  saveSettings,
  getKnowledge,
  saveKnowledge,
  getAllHistory,
  getUserState,
  saveUserMessage,
  setUserPaused
};
