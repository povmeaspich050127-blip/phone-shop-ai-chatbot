const { GoogleGenerativeAI } = require('@google/generative-ai');
const { getSettings, getKnowledge } = require('./storage');

const apiKey = process.env.GEMINI_API_KEY;
const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

let genAI = null;
if (apiKey && !apiKey.includes('your_gemini_api_key')) {
  genAI = new GoogleGenerativeAI(apiKey);
}

const GREETING_SCRIPT_KM = `បាទ សួស្តីបង! / បាទ ជម្រាបសួរបង! បងមានបញ្ហាអ្វីដែរទាក់ទងនឹងសេវាកម្មរបស់ពួកយើង ឬចង់ដឹងពីព័ត៌មានជួសជុល iPhone?
ជំនាញរបស់ពួកយើងអាចទុកចិត្តបាន ហើយរាល់អីវ៉ាន់ដែលបងយកមកជួសជុល មិនថាផ្នែកគ្រឿងបន្លាស់អ្វីទេ គឺបងអាចអង្គុយចាំយកបានចំពោះការជួសជុលទូរសព្ទគ្រប់ប្រភេទ!
🚚 សេវាកម្មដឹកជញ្ជូន៖ បងកុម្មង់ថ្ងៃនេះ ប្អូននឹងដាក់ជូនថ្ងៃនេះដែរ មិនថានៅភ្នំពេញ ឬនៅខេត្តទេ!
- នៅភ្នំពេញ៖ កុម្មង់ភ្លាម ដាក់ Grab ឬសេវាដឹកជញ្ជូនយកទៅដល់ទីតាំងបងភ្លាម។
- នៅខេត្ត៖ កុម្មង់ថ្ងៃនេះ ដាក់ផ្ញើជូនថ្ងៃនេះដែរ។

📱 ទទួលជួសជុល៖ iPhone និង iPad គ្រប់អាការៈ
📍 ទីតាំង៖ សំណង់ 12 (ជិតផ្សារជីបម៉ុង)
🗺️ ផែនទី៖ https://maps.app.goo.gl/7oZeRryd3fs2MQjQ7?g_st=ic (ចុចទីនេះដើម្បីមើលទីតាំង)
📞 ទំនាក់ទំនងសាកសួរព័ត៌មាន៖
- ទូរស័ព្ទ (Cellcard)៖ 076 345 6726
- Telegram៖ @Povmeaspich
💰 តម្លៃសមរម្យ គុណភាពល្អ និងមានការធានាជូន!`;

const GREETING_SCRIPT_EN = `Hello! Welcome to PMP Repair Phone!
How can we help you today regarding our iPhone & iPad repair services?
Our technicians are experienced and trustworthy — you can wait at our shop while we repair your device!
🚚 Delivery Service: Same-day delivery available for both Phnom Penh (via Grab/courier) and provinces!

📱 Services: iPhone & iPad repair (all issues)
📍 Location: Sangkat 12 (near Chip Mong Market)
🗺️ Map: https://maps.app.goo.gl/7oZeRryd3fs2MQjQ7?g_st=ic
📞 Contact us:
- Phone (Cellcard): 076 345 6726
- Telegram: @Povmeaspich
💰 Affordable prices, high quality, and warranty included!`;

function isKhmerText(text) {
  return /[\u1780-\u17FF]/.test(String(text || ''));
}

function getGreetingMatch(text) {
  const msg = String(text || '').trim().toLowerCase();
  if (msg.length > 60) return null;

  const kmTriggers = ['សួស្តី', 'សួស្ដី', 'ជម្រាបសួរ', 'ជំរាបសួរ', 'សួរស្តី', 'មានបញ្ហា', 'ចង់សួរ', 'មានចម្ងល់'];
  const enTriggers = ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening'];

  // បើជាអក្សរអង់គ្លេសសុទ្ធ ឬចាប់ផ្តើមដោយពាក្យស្វាគមន៍អង់គ្លេស -> ឆ្លើយជាអង់គ្លេស
  if (!isKhmerText(msg) && enTriggers.some((t) => msg === t || msg.startsWith(t + ' ') || msg.startsWith(t + ','))) {
    return GREETING_SCRIPT_EN;
  }

  // បើជាអក្សរខ្មែរ -> ឆ្លើយជាខ្មែរ
  if (kmTriggers.some((t) => msg.includes(t))) {
    return GREETING_SCRIPT_KM;
  }

  return null;
}

function buildSystemPrompt(replyInEnglish) {
  const settings = getSettings();
  const knowledge = getKnowledge();

  const langRule = replyInEnglish
    ? `CRITICAL LANGUAGE RULE: The customer is speaking ENGLISH. You MUST reply 100% in natural, polite ENGLISH ONLY. Do NOT use a single Khmer character in your reply!`
    : `CRITICAL LANGUAGE RULE: The customer is speaking KHMER. You MUST reply 100% in pure, grammatically correct KHMER spelling (official Khmer dictionary). NEVER mix Lao, Thai, or typo characters. Address the customer as "បង".`;

  return `You are the official AI customer support assistant for "PMP Repair Phone" (Phnom Penh).

${langRule}

Shop Info:
- Address: ${settings.shop_address} (Sangkat 12, near Chip Mong Market)
- Google Maps: ${settings.shop_map_url}
- Phone (Cellcard): ${settings.shop_phone}
- Telegram: ${settings.shop_telegram}
- Hours: ${settings.business_hours}

Inventory, Prices & Policies (Knowledge Base):
${JSON.stringify(knowledge, null, 2)}

RULES:
1. Location Inquiries: Always include Sangkat 12 (near Chip Mong Market), Google Maps link https://maps.app.goo.gl/7oZeRryd3fs2MQjQ7?g_st=ic, phone 076 345 6726, and Telegram @Povmeaspich.
2. Battery Replacement Policy: Quote the exact price from the Knowledge Base (e.g., iPhone 14 Pro Max = $20), and explain:
   - 1-month full warranty on battery replacement.
   - Wait time is 30 minutes to 1 hour max because we never rush — we work cleanly and carefully to guarantee quality.
   - We are honest and never overcharge; we want customers to have a long-lasting, trustworthy battery.
3. Other Prices (OLED, LCD, Back Glass): Quote exact prices from the Knowledge Base.
4. Keep answers polite, clear, and concise.`;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateAIReply(userMessage, chatHistory = []) {
  const fastGreeting = getGreetingMatch(userMessage);
  if (fastGreeting) {
    return fastGreeting;
  }

  if (!genAI) {
    return 'សូមអភ័យទោស! ប្រព័ន្ធ AI មិនទាន់បានកំណត់ GEMINI_API_KEY នៅក្នុង .env នៅឡើយទេ។';
  }

  // កំណត់ភាសាតបដោយផ្អែកលើសារបច្ចុប្បន្នរបស់ភ្ញៀវ
  const replyInEnglish = !isKhmerText(userMessage);
  const systemInstruction = buildSystemPrompt(replyInEnglish);

  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction
  });

  const formattedHistory = chatHistory
    .slice(-6)
    .map((msg) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }]
    }));

  while (formattedHistory.length > 0 && formattedHistory[0].role !== 'user') {
    formattedHistory.shift();
  }

  const maxRetries = 3;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const chat = model.startChat({
        history: formattedHistory,
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 600
        }
      });

      const result = await chat.sendMessage(userMessage);
      return result.response.text().trim();
    } catch (err) {
      const isOverloaded = err.status === 503 || String(err.message).includes('503');
      if (isOverloaded && attempt < maxRetries) {
        await sleep(1500 * attempt);
        continue;
      }
      console.error('[Gemini API Error]:', err);
      throw err;
    }
  }
}

async function generateAIReplyFromAudio(audioUrl) {
  if (!genAI) {
    return 'សូមអភ័យទោស! ប្រព័ន្ធ AI មិនទាន់បានកំណត់ GEMINI_API_KEY នៅក្នុង .env នៅឡើយទេ។';
  }

  const maxRetries = 3;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(audioUrl);
      if (!res.ok) throw new Error(`Failed to download audio: HTTP ${res.status}`);
      const arrayBuffer = await res.arrayBuffer();
      const base64Audio = Buffer.from(arrayBuffer).toString('base64');
      const mimeType = res.headers.get('content-type') || 'audio/mp4';

      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: buildSystemPrompt(false)
      });

      const result = await model.generateContent([
        { inlineData: { mimeType, data: base64Audio } },
        {
          text: 'Listen to this customer voice message carefully. If they speak ENGLISH, reply 100% in ENGLISH ONLY. If they speak KHMER, reply 100% in correct KHMER ONLY. Follow all PMP Repair Phone rules and prices.'
        }
      ]);

      return result.response.text().trim();
    } catch (err) {
      const isOverloaded = err.status === 503 || String(err.message).includes('503');
      if (isOverloaded && attempt < maxRetries) {
        await sleep(1500 * attempt);
        continue;
      }
      console.error('[Gemini Audio Error]:', err);
      throw err;
    }
  }
}

module.exports = { generateAIReply, generateAIReplyFromAudio, isKhmerText };
