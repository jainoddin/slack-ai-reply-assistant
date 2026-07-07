chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-panel') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].url.includes('app.slack.com')) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'toggle-panel' });
      }
    });
  }
});
