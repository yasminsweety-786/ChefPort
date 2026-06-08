/**
 * ChefPort Background Service Worker
 * Handles GitHub API operations, authorization, and local storage state.
 */

// Import shared utilities
importScripts('utils.js');

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'pushToGitHub') {
    handlePushRequest(request.data, sender.tab ? sender.tab.id : null)
      .then(result => {
        sendResponse({ success: true, data: result });
      })
      .catch(error => {
        console.error('ChefPort: GitHub push failed', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keeps the message channel open for asynchronous sendResponse
  }
  
  if (request.action === 'getSettings') {
    getSettings()
      .then(settings => sendResponse({ success: true, settings }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
});

/**
 * Retrieves extension settings from local storage.
 */
function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['githubToken', 'githubRepo', 'autoPushEnabled', 'lastPushStatus'], (items) => {
      resolve({
        githubToken: items.githubToken || '',
        githubRepo: items.githubRepo || '',
        autoPushEnabled: items.autoPushEnabled !== false, // Default to true if not set
        lastPushStatus: items.lastPushStatus || null
      });
    });
  });
}

/**
 * Encodes string to base64 with support for Unicode characters.
 */
function toBase64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

/**
 * Handles the logic of pushing the CodeChef solution to GitHub.
 * @param {Object} submission - Submission details containing language, problemCode, submissionId, etc.
 * @param {number|null} tabId - The ID of the tab that sent the message (used for code extraction)
 */
async function handlePushRequest(submission, tabId) {
  const settings = await getSettings();
  
  if (!settings.githubToken) {
    throw new Error('GitHub Personal Access Token is missing. Please configure it in the ChefPort extension popup.');
  }
  if (!settings.githubRepo) {
    throw new Error('GitHub repository is missing. Please configure it in the ChefPort extension popup.');
  }
  if (!settings.autoPushEnabled) {
    throw new Error('Auto-Push is currently disabled in settings.');
  }

  const { problemCode, language, submissionId, domFallbackCode } = submission;
  
  if (!problemCode || !language) {
    throw new Error('Invalid submission data received: missing language or problem code.');
  }

  // 1. Primary code extraction: Execute in main page context (bypasses CSP)
  let code = null;
  if (tabId) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tabId },
        world: 'MAIN',
        func: () => {
          let codeVal = null;
          // Check for Ace Editor instance
          const aceEl = document.querySelector('.ace_editor');
          if (aceEl) {
            if (aceEl.env && aceEl.env.editor) {
              codeVal = aceEl.env.editor.getValue();
            } else if (aceEl.editor) {
              codeVal = aceEl.editor.getValue();
            }
          }
          // Check for Monaco Editor instance
          if (!codeVal && window.monaco && window.monaco.editor) {
            const editors = window.monaco.editor.getEditors();
            if (editors && editors.length > 0) {
              codeVal = editors[0].getValue();
            }
          }
          return codeVal;
        }
      });

      if (results && results[0] && results[0].result) {
        code = results[0].result;
        console.log('ChefPort: Clean code extracted from page context via chrome.scripting API.');
      }
    } catch (err) {
      console.warn('ChefPort: chrome.scripting extraction failed, falling back. Error:', err.message);
    }
  }

  // 2. Fallback to DOM-scraped code if main world injection returned nothing
  if (!code) {
    code = domFallbackCode;
    console.log('ChefPort: Using DOM fallback code.');
  }

  if (!code) {
    throw new Error('Could not extract source code from editor.');
  }

  // Parse owner and repo name from config (e.g. "username/repo-name")
  const repoParts = settings.githubRepo.split('/');
  if (repoParts.length !== 2 || !repoParts[0] || !repoParts[1]) {
    throw new Error('Invalid repository format. Please use "owner/repo-name" format (e.g., "octocat/my-solutions").');
  }
  const [owner, repo] = repoParts;

  // Determine repository file path
  const path = ChefPortUtils.getRepoPath(problemCode, language);
  
  // Use submissionId or submissionHash to prevent duplicate push
  const submissionKey = submissionId || ChefPortUtils.getSubmissionHash(problemCode, code);
  
  // Verify duplication
  const alreadyPushed = await checkIsAlreadyPushed(submissionKey);
  if (alreadyPushed) {
    console.log(`ChefPort: Submission ${submissionKey} was already pushed. Skipping.`);
    return { skipped: true, path, reason: 'Duplicate submission' };
  }

  // Fetch the existing file from GitHub to check if it exists and get its SHA (required for update)
  let existingSha = null;
  const fileUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  
  const headers = {
    'Authorization': `token ${settings.githubToken}`,
    'Accept': 'application/vnd.github.v3+json',
    'Content-Type': 'application/json'
  };

  try {
    const getResponse = await fetch(fileUrl, { headers });
    if (getResponse.status === 200) {
      const fileData = await getResponse.json();
      existingSha = fileData.sha;
    } else if (getResponse.status !== 404) {
      const errData = await getResponse.json().catch(() => ({}));
      throw new Error(`Failed to check file existence: ${errData.message || getResponse.statusText}`);
    }
  } catch (err) {
    throw new Error(`GitHub Connection Error: ${err.message}`);
  }

  // Perform the PUT request to create/update the file on GitHub
  const body = {
    message: `CodeChef: ${problemCode.toUpperCase()} - Accepted Solution`,
    content: toBase64(code),
  };

  if (existingSha) {
    body.sha = existingSha;
  }

  try {
    const putResponse = await fetch(fileUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body)
    });

    if (putResponse.status === 200 || putResponse.status === 201) {
      const putData = await putResponse.json();
      
      // Save submission as successfully pushed
      await markAsPushed(submissionKey, path);
      
      // Update last push status
      const statusInfo = {
        success: true,
        problemCode,
        language,
        timestamp: Date.now(),
        path,
        htmlUrl: putData.content.html_url
      };
      
      await chrome.storage.local.set({ lastPushStatus: statusInfo });
      return statusInfo;
    } else {
      const errData = await putResponse.json().catch(() => ({}));
      throw new Error(`GitHub API Error: ${errData.message || putResponse.statusText}`);
    }
  } catch (err) {
    // Save failed status info
    const statusInfo = {
      success: false,
      problemCode,
      language,
      timestamp: Date.now(),
      error: err.message
    };
    await chrome.storage.local.set({ lastPushStatus: statusInfo });
    throw err;
  }
}

/**
 * Checks if a submission key has already been pushed successfully.
 */
function checkIsAlreadyPushed(submissionKey) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['pushedSubmissions'], (items) => {
      const pushed = items.pushedSubmissions || {};
      resolve(!!pushed[submissionKey]);
    });
  });
}

/**
 * Marks a submission key as successfully pushed in storage.
 */
function markAsPushed(submissionKey, path) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['pushedSubmissions'], (items) => {
      const pushed = items.pushedSubmissions || {};
      pushed[submissionKey] = {
        path,
        timestamp: Date.now()
      };
      chrome.storage.local.set({ pushedSubmissions: pushed }, resolve);
    });
  });
}
