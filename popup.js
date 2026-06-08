/**
 * ChefPort Extension Popup Script
 * Handles settings configuration, storage bindings, and status updates.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const tokenInput = document.getElementById('token-input');
  const repoInput = document.getElementById('repo-input');
  const autopushToggle = document.getElementById('autopush-toggle');
  const statusContainer = document.getElementById('status-container');
  const saveBadge = document.getElementById('save-feedback');

  let saveDebounceTimer = null;

  // 1. Load settings from storage and initialize UI
  chrome.storage.local.get(
    ['githubToken', 'githubRepo', 'autoPushEnabled', 'lastPushStatus'],
    (items) => {
      if (chrome.runtime.lastError) {
        console.error('ChefPort: Storage load failed', chrome.runtime.lastError);
        return;
      }

      if (items.githubToken) tokenInput.value = items.githubToken;
      if (items.githubRepo) repoInput.value = items.githubRepo;
      
      // Default auto-push to true if not explicitly disabled
      autopushToggle.checked = items.autoPushEnabled !== false;

      // Render the last push status details
      renderStatus(items.lastPushStatus);
    }
  );

  // 2. Setup event listeners for auto-saving config (Debounced)
  const inputs = [tokenInput, repoInput];
  inputs.forEach(input => {
    input.addEventListener('input', triggerAutoSave);
  });

  autopushToggle.addEventListener('change', () => {
    // Save toggle immediately on click
    chrome.storage.local.set({ autoPushEnabled: autopushToggle.checked }, () => {
      showSavedBadge();
    });
  });

  /**
   * Debounces and saves user inputs into local storage.
   */
  function triggerAutoSave() {
    if (saveDebounceTimer) {
      clearTimeout(saveDebounceTimer);
    }

    saveDebounceTimer = setTimeout(() => {
      const token = tokenInput.value.trim();
      const repo = repoInput.value.trim();

      chrome.storage.local.set({
        githubToken: token,
        githubRepo: repo
      }, () => {
        showSavedBadge();
      });
    }, 400); // 400ms debounce
  }

  /**
   * Displays the "Saved" indicator temporarily.
   */
  function showSavedBadge() {
    saveBadge.classList.add('show');
    setTimeout(() => {
      saveBadge.classList.remove('show');
    }, 1500);
  }

  /**
   * Helper function to format timestamp as relative elapsed time.
   */
  function formatRelativeTime(timestamp) {
    if (!timestamp) return 'Unknown time';
    const now = Date.now();
    const diff = now - timestamp;
    
    if (diff < 60000) {
      return 'Just now';
    }
    
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) {
      return `${minutes}m ago`;
    }
    
    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
      return `${hours}h ago`;
    }
    
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Formats and builds the HTML layout for the last push status card.
   */
  function renderStatus(status) {
    if (!status) {
      statusContainer.innerHTML = '<div class="empty-state">No submissions recorded yet</div>';
      return;
    }

    const { success, problemCode, language, timestamp, path, htmlUrl, error } = status;
    const timeFormatted = formatRelativeTime(timestamp);

    if (success) {
      statusContainer.innerHTML = `
        <div class="status-display">
          <div class="status-row">
            <span>Status</span>
            <span class="status-value">
              <span class="status-indicator success"></span>Pushed
            </span>
          </div>
          <div class="status-row">
            <span>Problem</span>
            <span class="status-value">${problemCode.toUpperCase()}</span>
          </div>
          <div class="status-row">
            <span>Language</span>
            <span class="status-value">${language}</span>
          </div>
          <div class="status-row">
            <span>Uploaded</span>
            <span class="status-value">${timeFormatted}</span>
          </div>
          <div class="status-row" style="margin-top: 4px; padding-top: 6px; border-top: 1px dashed rgba(255,255,255,0.05);">
            <span>File Path</span>
            <a href="${htmlUrl || '#'}" target="_blank" class="status-value-link">
              ${path.split('/').pop()}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle;">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
            </a>
          </div>
        </div>
      `;
    } else {
      statusContainer.innerHTML = `
        <div class="status-display">
          <div class="status-row">
            <span>Status</span>
            <span class="status-value" style="color: var(--error);">
              <span class="status-indicator failed"></span>Failed
            </span>
          </div>
          <div class="status-row">
            <span>Problem</span>
            <span class="status-value">${problemCode ? problemCode.toUpperCase() : 'N/A'}</span>
          </div>
          <div class="status-row">
            <span>Time</span>
            <span class="status-value">${timeFormatted}</span>
          </div>
          <div class="status-row" style="flex-direction: column; align-items: flex-start; gap: 4px; margin-top: 4px; padding-top: 6px; border-top: 1px dashed rgba(255,255,255,0.05);">
            <span style="color: var(--text-muted);">Error Details</span>
            <span style="color: #f87171; word-break: break-word; font-size: 11px; line-height: 1.4;">${error || 'Unknown error'}</span>
          </div>
        </div>
      `;
    }
  }
});
