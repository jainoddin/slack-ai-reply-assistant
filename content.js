let slackReader = new SlackReader(CONFIG);
let aiService = new AIService();
let lastMessagesHash = '';

function injectUI() {
  if (document.getElementById('slack-ai-panel')) return;

  const launcher = document.createElement('div');
  launcher.id = 'slack-ai-launcher';
  launcher.title = "Jain's AI Reply";
  launcher.innerHTML = `<img src="${chrome.runtime.getURL('logo.png')}" alt="AI">`;
  document.body.appendChild(launcher);

  const panel = document.createElement('div');
  panel.id = 'slack-ai-panel';
  panel.classList.add('hidden');

  panel.innerHTML = `
    <div class="ai-panel-header">
      <div class="ai-title">
        <img src="${chrome.runtime.getURL('logo.png')}" alt="logo" style="height: 40px; width: auto; max-width: 160px; margin-right: 8px; border-radius: 4px;">
        <span>Jain's AI Reply</span>
      </div>
      <div class="ai-controls">
        <select id="ai-tone" title="Select Tone">
          <option value="professional">Professional</option>
          <option value="friendly">Friendly</option>
          <option value="concise">Concise</option>
        </select>
        <button id="ai-toggle-btn" title="Close Panel">✕</button>
      </div>
    </div>
    <div class="ai-panel-content">
      <textarea id="ai-draft-input" placeholder="Type your idea here (Telugu/English)..." rows="2"></textarea>
      <button id="ai-generate-draft-btn">✨ Rewrite / Translate</button>
      
      <div id="ai-loading" style="display:none;">
        <div class="spinner"></div> <span>Generating...</span>
      </div>
      <div id="ai-replies"></div>
      <div id="ai-error" style="display:none;"></div>
    </div>
  `;
  document.body.appendChild(panel);

  launcher.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    panel.classList.toggle('hidden');
  });

  document.getElementById('ai-toggle-btn').addEventListener('click', () => {
    panel.classList.add('hidden');
  });

  document.getElementById('ai-tone').addEventListener('change', () => {
    triggerAnalysis(true, false); // Force update on tone change
  });

  document.getElementById('ai-generate-draft-btn').addEventListener('click', () => {
    triggerAnalysis(true, true); // Force update using draft
  });
}

function updateRepliesUI(replies) {
  const container = document.getElementById('ai-replies');
  container.innerHTML = '';

  // Convert all keys to lowercase to ensure we match them
  const normalizedReplies = {};
  for (let key in replies) {
    normalizedReplies[key.toLowerCase()] = replies[key];
  }

  ['short', 'medium', 'detailed'].forEach(type => {
    // If AI used slightly different keys, try to find a match
    const replyText = normalizedReplies[type] || normalizedReplies[type + ' reply'] || null;

    if (replyText) {
      const div = document.createElement('div');
      div.className = 'ai-reply-box';
      div.innerHTML = `
        <div class="ai-reply-header">
          <span class="ai-reply-type">${type}</span>
          <div class="ai-reply-actions">
            <button class="ai-action-btn ai-copy-btn" data-text="${encodeURIComponent(replyText)}">Copy</button>
            <button class="ai-action-btn ai-insert-btn" data-text="${encodeURIComponent(replyText)}">Insert</button>
          </div>
        </div>
        <div class="ai-reply-text">${replyText}</div>
      `;
      container.appendChild(div);
    }
  });

  // If we still found nothing but there are keys, just display whatever keys came back
  if (container.innerHTML === '' && Object.keys(replies).length > 0) {
    Object.keys(replies).forEach(key => {
      const replyText = replies[key];
      if (typeof replyText === 'string') {
        const div = document.createElement('div');
        div.className = 'ai-reply-box';
        div.innerHTML = `
          <div class="ai-reply-header">
            <span class="ai-reply-type">${key}</span>
            <div class="ai-reply-actions">
              <button class="ai-action-btn ai-copy-btn" data-text="${encodeURIComponent(replyText)}">Copy</button>
              <button class="ai-action-btn ai-insert-btn" data-text="${encodeURIComponent(replyText)}">Insert</button>
            </div>
          </div>
          <div class="ai-reply-text">${replyText}</div>
        `;
        container.appendChild(div);
      }
    });
  }

  // Attach button events
  document.querySelectorAll('.ai-insert-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const text = decodeURIComponent(e.currentTarget.getAttribute('data-text'));
      slackReader.insertReply(text);
    });
  });

  document.querySelectorAll('.ai-copy-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const text = decodeURIComponent(e.currentTarget.getAttribute('data-text'));
      navigator.clipboard.writeText(text);
      const originalText = e.currentTarget.innerText;
      e.currentTarget.innerText = "Copied!";
      setTimeout(() => e.currentTarget.innerText = originalText, 2000);
    });
  });
}

function playNotificationSound() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
    oscillator.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.1);

    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.5);
  } catch (e) {
    console.error("Audio error", e);
  }
}

let lastChatHash = '';

async function triggerAnalysis(force = false, useDraft = false) {
  const messages = slackReader.getMessages();
  const chatTitle = slackReader.getChatTitle();

  if (messages.length === 0) {
    document.getElementById('ai-error').innerText = "No messages found. (Slack UI might have changed, selectors failing)";
    document.getElementById('ai-error').style.display = 'block';
    return;
  }

  const currentChatHash = JSON.stringify(messages);
  const isNewMessages = currentChatHash !== lastChatHash;

  // Detect if there's a new message for notification
  if (isNewMessages && lastChatHash !== '') {
    const latestMessage = messages[messages.length - 1];
    if (latestMessage.isMention && !latestMessage.sender.toLowerCase().includes(CONFIG.USER_NAME)) {
      playNotificationSound();
      const panel = document.getElementById('slack-ai-panel');
      if (panel && panel.classList.contains('minimized')) {
        panel.classList.remove('minimized');
      }
    }
  }

  // If this is just a background check and messages haven't changed, DO NOT reset the UI
  if (!force && !isNewMessages) {
    return;
  }

  lastChatHash = currentChatHash;

  const customDraft = document.getElementById('ai-draft-input') ? document.getElementById('ai-draft-input').value.trim() : '';
  const draftText = useDraft ? customDraft : '';
  const latestMessage = messages[messages.length - 1];

  // If the last message is sent by the user AND they haven't typed any draft, wait for others
  if (!draftText && latestMessage.sender.toLowerCase().includes(CONFIG.USER_NAME.toLowerCase())) {
    document.getElementById('ai-loading').style.display = 'none';
    document.getElementById('ai-replies').innerHTML = '';
    document.getElementById('ai-error').innerText = "Waiting for others to reply... (Or type your idea in the box above and click Rewrite)";
    document.getElementById('ai-error').style.display = 'block';
    return;
  }

  // Prevent duplicate API calls for the exact same draft state
  const hash = currentChatHash + draftText;
  if (hash === lastMessagesHash && !force) return;
  lastMessagesHash = hash;

  document.getElementById('ai-loading').style.display = 'flex';
  document.getElementById('ai-replies').innerHTML = '';
  document.getElementById('ai-error').style.display = 'none';

  try {
    const tone = document.getElementById('ai-tone').value;
    const replies = await aiService.generateReplies(messages, { chatTitle }, tone, draftText);
    updateRepliesUI(replies);
  } catch (e) {
    document.getElementById('ai-error').innerText = e.message;
    document.getElementById('ai-error').style.display = 'block';
    // Clear hash so it tries again on next update
    lastMessagesHash = '';
  } finally {
    document.getElementById('ai-loading').style.display = 'none';
  }
}

// Inject UI initially
if (document.body) {
  injectUI();
  setTimeout(() => triggerAnalysis(), 2000);
}

// Observe DOM for new messages or chat switches
const observer = new MutationObserver((mutations) => {
  if (!document.getElementById('slack-ai-panel')) {
    injectUI();
  }

  clearTimeout(window.analysisTimeout);
  window.analysisTimeout = setTimeout(() => {
    triggerAnalysis();
  }, 1500); // 1.5s debounce
});

observer.observe(document.body, { childList: true, subtree: true });

// Listen for Keyboard Shortcut Command from background.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'toggle-panel') {
    const panel = document.getElementById('slack-ai-panel');
    if (panel) {
      panel.classList.toggle('hidden');
    }
  }
  sendResponse({ status: "ok" });
  return true;
});

// --- Slack "Always Online" Keep-Alive Feature ---
function keepSlackActive() {
  console.log("🟢 [AI Reply Assistant] Always Online feature started (9:00 AM to 6:30 PM)!");

  // Every 3 minutes, simulate activity to prevent Slack from setting status to 'Away'
  setInterval(() => {
    try {
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();

      const currentTimeInMinutes = hours * 60 + minutes;
      const startTimeInMinutes = 9 * 60; // 9:00 AM
      const endTimeInMinutes = 18 * 60 + 30; // 6:30 PM (18:30)

      // Only keep active between 9:00 AM and 6:30 PM
      if (currentTimeInMinutes >= startTimeInMinutes && currentTimeInMinutes <= endTimeInMinutes) {
        // Simulate a random mouse movement
        document.dispatchEvent(new MouseEvent('mousemove', {
          view: window, bubbles: true, cancelable: true,
          clientX: Math.random() * window.innerWidth, clientY: Math.random() * window.innerHeight
        }));

        // Simulate pressing the Shift key
        document.dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Shift', code: 'ShiftLeft', keyCode: 16, which: 16, bubbles: true
        }));

        console.log("🟢 [AI Reply Assistant] Working hours: Fake activity dispatched to keep you online!");
      } else {
        console.log("🌙 [AI Reply Assistant] After hours: Letting Slack go to Away/Offline naturally.");
      }
    } catch (e) {
      // Ignore errors silently
    }
  }, 3 * 60 * 1000); // 3 minutes
}

// Start the keep-alive automatically
keepSlackActive();
