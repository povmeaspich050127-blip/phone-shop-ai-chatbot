# Phone Shop AI Chatbot (Node.js + Gemini AI + Messenger Webhook)

ប្រព័ន្ធ AI Chatbot សម្រាប់ហាង **ទិញ-លក់ និងជួសជុលទូរសព្ទ** ដែលមាន៖
- **ប៊ូតុងបិទ/បើក AI (ON/OFF Switch)** លើ Admin Dashboard (បើកលើទូរសព្ទបាន)
- **Context & Reasoning** ដោយប្រើ Gemini AI ភ្ជាប់ជាមួយ `data/knowledge.json` (តម្លៃទូរសព្ទ, អេក្រង់, កាមេរ៉ា, អស់សេវា, រលត់, ឆ្លង)
- **Auto-Handoff** បិទ Bot ដោយស្វ័យប្រវត្តិសម្រាប់ភ្ញៀវដែលសុំជួបជាង ឬម្ចាស់ហាង
- **Test Chat** អាចសាកល្បងសួរ AI ក្នុង Browser ភ្លាមៗដោយមិនទាន់ចាំភ្ជាប់ Facebook

## របៀបតំឡើង និងដំណើរការលើកុំព្យូទ័រ (Local)

1. Extract ZIP file រួចបើក Folder `phone-shop-ai-chatbot` នៅក្នុង Code Editor (Antigravity / VS Code)។
2. បើក Terminal ក្នុង Folder នោះ រួចវាយពាក្យ៖
   ```bash
   npm install
   ```
3. Copy ឯកសារ `.env.example` ទៅជា `.env` រួចបំពេញ `GEMINI_API_KEY` (និង `FB_PAGE_ACCESS_TOKEN` ពេលភ្ជាប់ Facebook Page)៖
   ```bash
   cp .env.example .env
   ```
4. ដំណើរការ Server៖
   ```bash
   npm run dev
   ```
5. បើក Browser ចូលទៅកាន់ `http://localhost:3000` ដើម្បីចុចប៊ូតុង **Enable AI** និងសាកល្បង Test Chat!

## របៀបភ្ជាប់ទៅ Facebook Page (24/7)
1. Upload កូដនេះទៅ GitHub រួច Deploy នៅលើ **Render** ឬ VPS (ដើម្បីឱ្យដើរ ២៤ ម៉ោង)។
2. ដាក់ Environment Variables (`GEMINI_API_KEY`, `FB_VERIFY_TOKEN`, `FB_PAGE_ACCESS_TOKEN`) នៅលើ Server។
3. នៅក្នុង **Meta for Developers** -> Messenger Settings -> Webhooks៖
   - Callback URL: `https://your-domain.onrender.com/webhook`
   - Verify Token: ដាក់ដូច `FB_VERIFY_TOKEN` ក្នុង `.env`
   - Subscribe ទៅ event `messages`។
