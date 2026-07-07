class SlackReader {
  constructor(config) {
    this.config = config;
  }

  getMessages() {
    const messages = [];
    const elements = document.querySelectorAll(this.config.SELECTORS.MESSAGES_CONTAINER);
    
    // Get last 20 messages for context
    const recentElements = Array.from(elements).slice(-20);
    
    recentElements.forEach(el => {
      const textEl = el.querySelector(this.config.SELECTORS.MESSAGE_TEXT);
      const senderEl = el.querySelector(this.config.SELECTORS.SENDER_NAME);
      
      if (textEl && senderEl) {
        const text = textEl.innerText;
        const sender = senderEl.innerText;
        messages.push({
          sender: sender,
          text: text,
          isMention: text.toLowerCase().includes('@' + this.config.USER_NAME) || text.toLowerCase().includes(this.config.USER_NAME)
        });
      }
    });
    
    return messages;
  }

  getChatTitle() {
    const titleEl = document.querySelector(this.config.SELECTORS.CHAT_TITLE);
    return titleEl ? titleEl.innerText : 'Current Chat';
  }

  getDraftText() {
    const inputEl = document.querySelector(this.config.SELECTORS.MESSAGE_INPUT);
    return inputEl ? inputEl.innerText.trim() : '';
  }

  insertReply(text) {
    const inputEl = document.querySelector(this.config.SELECTORS.MESSAGE_INPUT);
    if (inputEl) {
      // Clear existing content and insert new text
      inputEl.innerHTML = `<p>${text}</p>`;
      
      // Dispatch input event so Slack's Quill editor registers the change
      const event = new Event('input', { bubbles: true, cancelable: true });
      inputEl.dispatchEvent(event);
      
      // Also dispatch keyup to trigger button states
      const keyEvent = new KeyboardEvent('keyup', { bubbles: true });
      inputEl.dispatchEvent(keyEvent);
      
      // Focus the input so user can just press Enter to send
      inputEl.focus();
    } else {
      console.error('Slack message input box not found.');
    }
  }
}
