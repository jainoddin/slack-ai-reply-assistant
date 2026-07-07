document.addEventListener('DOMContentLoaded', () => {
  const apiKeyInput = document.getElementById('api-key');
  const saveBtn = document.getElementById('save-btn');
  const statusEl = document.getElementById('status');

  // Load saved key
  chrome.storage.local.get(['groqApiKey'], (result) => {
    if (result.groqApiKey) {
      apiKeyInput.value = result.groqApiKey;
    }
  });

  // Save key on button click
  saveBtn.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    chrome.storage.local.set({ groqApiKey: key }, () => {
      statusEl.textContent = 'Settings saved successfully!';
      statusEl.className = 'success';
      setTimeout(() => { 
        statusEl.textContent = ''; 
        statusEl.className = '';
      }, 3000);
    });
  });
});
