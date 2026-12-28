const axios = require('axios');

async function sendMessage(recipientId, text) {
  const token = process.env.FB_PAGE_ACCESS_TOKEN;
  if (!token || token.includes('your_facebook_page_access_token')) {
    console.warn('[Facebook] Missing FB_PAGE_ACCESS_TOKEN. Skipping Graph API send.');
    return false;
  }

  const url = `https://graph.facebook.com/v20.0/me/messages?access_token=${token}`;
  try {
    await axios.post(url, {
      recipient: { id: recipientId },
      messaging_type: 'RESPONSE',
      message: { text }
    });
    return true;
  } catch (err) {
    console.error('[Facebook Send Error]:', err.response?.data || err.message);
    return false;
  }
}

async function sendTypingIndicator(recipientId, isTyping = true) {
  const token = process.env.FB_PAGE_ACCESS_TOKEN;
  if (!token || token.includes('your_facebook_page_access_token')) return;

  const url = `https://graph.facebook.com/v20.0/me/messages?access_token=${token}`;
  try {
    await axios.post(url, {
      recipient: { id: recipientId },
      sender_action: isTyping ? 'typing_on' : 'typing_off'
    });
  } catch (err) {
    // Ignore typing indicator errors
  }
}

module.exports = { sendMessage, sendTypingIndicator };
