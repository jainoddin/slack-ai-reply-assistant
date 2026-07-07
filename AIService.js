class AIService {
  constructor() {
    this.apiKey = '';
    this.loadApiKey();
  }

  async loadApiKey() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['groqApiKey'], (result) => {
        this.apiKey = result.groqApiKey || '';
        resolve(this.apiKey);
      });
    });
  }

  async generateReplies(messages, context, mode = 'professional', draftText = '') {
    if (!this.apiKey) {
      await this.loadApiKey();
      if (!this.apiKey) {
        throw new Error('Groq API Key is missing. Please set it in the extension settings (click the extension icon).');
      }
    }

    const conversationText = messages.map(m => `${m.sender}: ${m.text}`).join('\n');
    
    let systemPrompt = `You are an AI reply assistant for Slack. The user is in a chat named "${context.chatTitle}". 
    The current user's name is "${typeof CONFIG !== 'undefined' ? CONFIG.USER_NAME : 'jainoddin'}".\n`;

    if (draftText) {
      systemPrompt += `The user wants to reply with this specific idea: "${draftText}".
      (The idea might be in Telugu, Tanglish, broken English, or have spelling mistakes).
      Your task is to translate it to perfect English if needed, fix grammar/spelling, and generate exactly three professional reply options based on this idea: Short, Medium, and Detailed.
      Tone: ${mode}.`;
    } else {
      systemPrompt += `Read the following conversation carefully. If someone explicitly mentions or addresses ${typeof CONFIG !== 'undefined' ? CONFIG.USER_NAME : 'jainoddin'}, your suggested replies MUST automatically tag/mention that sender back (e.g. "@SenderName").
      Generate exactly three reply suggestions: Short, Medium, and Detailed.
      Tone: ${mode}.`;
    }

    systemPrompt += `\nReturn the response ONLY in this JSON format:
    {
      "short": "Short text here",
      "medium": "Medium text here",
      "detailed": "Detailed text here"
    }`;

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Conversation:\n${conversationText}` }
          ]
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Groq API Error:", errorText);
        let errorMsg = `API Error ${response.status}`;
        try {
          const parsed = JSON.parse(errorText);
          if (parsed.error && parsed.error.message) {
            errorMsg += `: ${parsed.error.message}`;
          }
        } catch(e) {}
        throw new Error(errorMsg);
      }

      const data = await response.json();
      const textContent = data.choices[0].message.content;
      
      // Attempt to extract JSON from the text if it includes markdown wrappers
      let jsonString = textContent;
      const jsonMatch = textContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonString = jsonMatch[0];
      }
      
      let content;
      try {
        content = JSON.parse(jsonString);
      } catch(parseError) {
        console.warn("Could not parse JSON, falling back to raw text", textContent);
        content = { "Reply": textContent.trim() };
      }
      return content;
    } catch (error) {
      console.error("AI Service Error:", error);
      throw error;
    }
  }
}
