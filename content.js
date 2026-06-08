/**
 * ChefPort Content Script
 * Runs on CodeChef pages. Detects submissions, extracts source code,
 * and communicates with the background service worker.
 */

// State tracking
let isMonitoring = false;
let monitorTimeoutId = null;
let lastDetectedResult = null;
let submitButtonCooldown = false;

// Initialize content script
console.log('ChefPort: Content script loaded and active.');
init();

/**
 * Main initialization function.
 * Sets up event listeners and handles page-specific initial state (like viewsolution page).
 */
function init() {
  // 1. Setup Submit click listeners (IDE page / problems page)
  document.addEventListener('click', handleGlobalClick, true);
  document.addEventListener('keydown', handleGlobalKeydown, true);

  // 2. Setup MutationObserver to watch for dynamic DOM updates (submission results)
  setupMutationObserver();

  // 3. Handle viewsolution page immediately if loaded directly
  if (window.location.pathname.includes('/viewsolution/')) {
    console.log('ChefPort: Viewsolution page detected. Parsing solution...');
    handleViewSolutionPage();
  }
}

/**
 * Listens for click events on elements that look like submit buttons.
 */
function handleGlobalClick(event) {
  const target = event.target;
  const button = target.closest('button, input[type="submit"], [role="button"]');
  
  if (!button) return;

  const btnText = (button.innerText || button.value || button.textContent || '').trim().toLowerCase();
  const hasSubmitClass = typeof button.className === 'string' && button.className.toLowerCase().includes('submit');
  
  // Trigger monitoring if button text contains 'submit' or has a submit class
  if (btnText.includes('submit') || hasSubmitClass) {
    if (submitButtonCooldown) return;
    
    // Prevent double trigger within 1 sec
    submitButtonCooldown = true;
    setTimeout(() => { submitButtonCooldown = false; }, 1000);

    console.log(`ChefPort: Submit button click detected ("${btnText}"). Starting monitoring...`);
    startMonitoring();
  }
}

/**
 * Listens for keyboard shortcuts that submit code (like Ctrl+Enter inside the editor).
 */
function handleGlobalKeydown(event) {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    const activeEl = document.activeElement;
    // Check if user is typing inside the editor
    if (activeEl && (activeEl.closest('.ace_editor') || activeEl.closest('.monaco-editor') || activeEl.tagName === 'TEXTAREA')) {
      console.log('ChefPort: Keyboard submit shortcut detected. Starting monitoring...');
      startMonitoring();
    }
  }
}

/**
 * Starts active monitoring mode when a submission is fired.
 */
function startMonitoring() {
  isMonitoring = true;
  lastDetectedResult = null;
  
  // Clear any existing timeouts
  if (monitorTimeoutId) {
    clearTimeout(monitorTimeoutId);
  }

  // Set a maximum monitoring window (2 minutes) to prevent endless scanning if submission hangs
  monitorTimeoutId = setTimeout(() => {
    if (isMonitoring) {
      console.log('ChefPort: Monitoring timed out (no final submission status detected within 2 mins).');
      isMonitoring = false;
    }
  }, 120000);
}

/**
 * Periodically or on DOM mutation checks for the final submission result.
 */
function setupMutationObserver() {
  const observer = new MutationObserver(() => {
    if (isMonitoring) {
      checkSubmissionResult();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });
}

/**
 * Scans the page DOM for final submission statuses (Accepted / Wrong Answer / etc).
 */
function checkSubmissionResult() {
  const result = findStatusInDOM();
  if (!result) return;

  // Prevent multiple executions for the same status text in the same monitoring cycle
  if (lastDetectedResult === result.detail) return;
  lastDetectedResult = result.detail;

  console.log(`ChefPort: Status detected -> ${result.status} (${result.detail})`);

  if (result.status === 'ACCEPTED') {
    isMonitoring = false; // Stop monitoring once final state is found
    if (monitorTimeoutId) clearTimeout(monitorTimeoutId);

    processAcceptedSubmission();
  } else if (result.status === 'FAILED') {
    isMonitoring = false;
    if (monitorTimeoutId) clearTimeout(monitorTimeoutId);

    showToast('info', '⚠ Not Accepted, skipping push', `Result: ${result.detail.toUpperCase()}`);
  }
}

/**
 * Searches the DOM for known submission status texts.
 */
function findStatusInDOM() {
  const isViewSolutionPage = window.location.pathname.includes('/viewsolution/');
  
  if (isViewSolutionPage) {
    // On viewsolution page, we can scan the entire page
    const allElements = document.querySelectorAll('*');
    for (const el of allElements) {
      const text = el.textContent.trim().toLowerCase();
      if (!text || text.length > 100) continue;
      
      const isAccepted = text.includes('correct answer') || text.includes('accepted') || text === 'ac' || text.includes('100 pts') || text.includes('100/100') || text.includes('result - correct') || text.includes('total score = 100%') || text.includes('you nailed it') || text === 'correct';
      const isFailed = text.includes('wrong answer') || text === 'wa' || text.includes('time limit exceeded') || text === 'tle' || text.includes('runtime error') || text === 're' || text.includes('compilation error') || text === 'cte' || text.includes('compile error') || text.includes('result - incorrect') || text === 'incorrect';
      
      if (isAccepted || isFailed) {
        return {
          status: isAccepted ? 'ACCEPTED' : 'FAILED',
          detail: text
        };
      }
    }
  } else {
    // On IDE/problem pages, we ONLY scan inside the active result panel/modal/popup
    const modal = document.querySelector('[class*="compile-submit-result"], [class*="submission__status"], [class*="run-status"], [role="dialog"], [class*="modal"], [class*="popup"], [class*="dialog"]');
    if (!modal) return null; // No active result container visible yet
    
    const elements = modal.querySelectorAll('*');
    for (const el of elements) {
      const text = el.textContent.trim().toLowerCase();
      if (!text || text.length > 100) continue;
      
      const isAccepted = text.includes('correct answer') || text.includes('accepted') || text === 'ac' || text.includes('100 pts') || text.includes('100/100') || text.includes('result - correct') || text.includes('total score = 100%') || text.includes('you nailed it') || text === 'correct';
      const isFailed = text.includes('wrong answer') || text === 'wa' || text.includes('time limit exceeded') || text === 'tle' || text.includes('runtime error') || text === 're' || text.includes('compilation error') || text === 'cte' || text.includes('compile error') || text.includes('result - incorrect') || text === 'incorrect';
      
      if (isAccepted || isFailed) {
        return {
          status: isAccepted ? 'ACCEPTED' : 'FAILED',
          detail: text
        };
      }
    }
  }
  
  return null;
}

/**
 * Extracts all relevant details for an accepted submission and requests the background script to push it.
 */
async function processAcceptedSubmission() {
  try {
    showToast('info', 'Processing CodeChef submission...', 'Extracting code and solution details');

    const problemCode = getProblemCode();
    const language = getLanguage();
    const domCode = extractCodeFromDOM();
    const submissionId = getSubmissionId();

    const payload = {
      problemCode,
      language,
      domFallbackCode: domCode,
      submissionId,
      submissionUrl: window.location.href,
      timestamp: Date.now()
    };

    console.log('ChefPort: Sending push request to background script...', payload);

    // Call background service worker
    chrome.runtime.sendMessage({ action: 'pushToGitHub', data: payload }, (response) => {
      // Handle extension context invalidated or unavailable
      if (chrome.runtime.lastError) {
        console.error('ChefPort: Chrome Runtime unavailable.', chrome.runtime.lastError);
        showToast('error', '✗ Push failed', 'Extension context invalidated. Please reload the page.');
        return;
      }

      if (response && response.success) {
        if (response.data && response.data.skipped) {
          showToast('info', '⚠ Already Pushed', `This solution was already uploaded previously: ${response.data.path}`);
        } else {
          showToast('success', '✓ Pushed to GitHub', `Uploaded successfully to: ${response.data.path}`);
        }
      } else {
        const errMsg = response ? response.error : 'Unknown background error';
        showToast('error', '✗ Push failed', errMsg);
      }
    });

  } catch (error) {
    console.error('ChefPort: Error extracting/processing submission', error);
    showToast('error', '✗ Extraction Error', error.message);
  }
}

/**
 * Handles the direct viewing of a solution page (/viewsolution/)
 */
function handleViewSolutionPage() {
  // Check if status is accepted
  const checkStatus = () => {
    const result = findStatusInDOM();
    if (result) {
      if (result.status === 'ACCEPTED') {
        processAcceptedSubmission();
      } else {
        console.log('ChefPort: Viewsolution is not Accepted. Skipping.');
      }
    } else {
      // Retry in 1s if not loaded yet
      setTimeout(checkStatus, 1000);
    }
  };
  
  // Start check with a small initial delay to let SPA load
  setTimeout(checkStatus, 1500);
}

/**
 * Extracts problem code from URL or DOM structure.
 */
function getProblemCode() {
  const path = window.location.pathname;
  const parts = path.split('/');
  
  // Standard format: /problems/PROBLEM_CODE
  const problemsIdx = parts.indexOf('problems');
  if (problemsIdx !== -1 && parts[problemsIdx + 1]) {
    return parts[problemsIdx + 1].toUpperCase();
  }
  
  // Submit format: /submit/PROBLEM_CODE
  const submitIdx = parts.indexOf('submit');
  if (submitIdx !== -1 && parts[submitIdx + 1]) {
    return parts[submitIdx + 1].toUpperCase();
  }

  // Viewsolution format: /viewsolution/ID, search DOM for problem link
  if (path.includes('/viewsolution/')) {
    const problemLink = document.querySelector('a[href*="/problems/"]');
    if (problemLink) {
      const href = problemLink.getAttribute('href');
      const match = href.match(/\/problems\/([A-Za-z0-9_]+)/);
      if (match) return match[1].toUpperCase();
    }

    // Secondary scan for "Problem:" label
    const elements = Array.from(document.querySelectorAll('div, span, p, td'));
    for (const el of elements) {
      if (el.textContent.includes('Problem:') || el.textContent.includes('Problem Code:')) {
        const cleanedText = el.textContent.replace(/Problem\s*Code:|Problem:/i, '').trim();
        const match = cleanedText.match(/[A-Za-z0-9_]+/);
        if (match) return match[0].toUpperCase();
      }
    }
  }

  // Fallback: search page title or headers
  const h1 = document.querySelector('h1');
  if (h1) {
    const match = h1.textContent.trim().match(/[A-Z0-9_]+/);
    if (match) return match[0];
  }

  return 'UNKNOWN';
}

/**
 * Extracts programming language from IDE selectors.
 */
function getLanguage() {
  const path = window.location.pathname;

  // If on viewsolution page, search metadata section
  if (path.includes('/viewsolution/')) {
    const elements = Array.from(document.querySelectorAll('div, span, p, td'));
    for (const el of elements) {
      if (el.textContent.includes('Language:')) {
        return el.textContent.replace('Language:', '').trim();
      }
    }
  }

  // IDE language selectors
  const selectors = [
    'button[class*="language"]',
    'div[class*="language"]',
    '[class*="lang-select"]',
    '#custom-select-language',
    '.language-select'
  ];

  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el && el.textContent) {
      const text = el.textContent.trim();
      if (text && text.length < 20) {
        return text;
      }
    }
  }

  // Fallback scanner for standard languages inside elements
  const commonLanguages = ['c++', 'python', 'java', 'c', 'rust', 'kotlin', 'golang', 'node', 'javascript', 'c#'];
  const candidates = Array.from(document.querySelectorAll('button, span, div, a'));
  for (const c of candidates) {
    const txt = c.textContent.trim().toLowerCase();
    if (commonLanguages.includes(txt)) {
      return c.textContent.trim();
    }
  }

  return 'C++17'; // Safe default
}

/**
 * Extracts submission ID from url or result interface.
 */
function getSubmissionId() {
  const path = window.location.pathname;
  
  // If view solution page, ID is in path
  const viewsolutionMatch = path.match(/\/viewsolution\/(\d+)/);
  if (viewsolutionMatch) {
    return viewsolutionMatch[1];
  }

  // Search DOM for "viewsolution" links which display submission IDs
  const links = Array.from(document.querySelectorAll('a[href*="/viewsolution/"]'));
  for (const link of links) {
    const href = link.getAttribute('href');
    const match = href.match(/\/viewsolution\/(\d+)/);
    if (match) return match[1];
  }

  // Search DOM text for typical "Submission ID" or "Solution ID"
  const matchText = document.body.innerText.match(/(?:submission\s*id|solution\s*id|submission)\s*[:#]?\s*(\d{8,})/i);
  if (matchText) {
    return matchText[1];
  }

  return null; // Fallback to code hashing
}

// Removed extractCode in favor of background chrome.scripting.executeScript

/**
 * Fallback code extractor that parses text content from textarea and code blocks in DOM.
 */
function extractCodeFromDOM() {
  // Check textareas (CodeChef submits using textarea forms)
  const textareas = Array.from(document.querySelectorAll('textarea'));
  for (const ta of textareas) {
    const val = ta.value;
    // Exclude the tiny input textarea inside Ace Editor
    if (val && val.length > 100 && !ta.classList.contains('ace_text-input')) {
      return val;
    }
  }

  // Check read-only pre/code segments (viewsolution page structure)
  const preElements = document.querySelectorAll('pre, code, .solution-code, .syntax-highlighter');
  for (const el of preElements) {
    // Avoid short texts or sample test cases
    if (el.textContent && el.textContent.trim().length > 100) {
      return el.textContent;
    }
  }

  // Attempt line-by-line ace layout concatenation
  const lines = Array.from(document.querySelectorAll('.ace_editor .ace_line'));
  if (lines.length > 0) {
    return lines.map(line => line.textContent).join('\n');
  }

  return null;
}

/**
 * Renders and handles custom toast notification overlays on the CodeChef UI.
 */
function showToast(type, title, message) {
  // Clear any existing toasts to prevent stacking overlapping boxes
  const existingToasts = document.querySelectorAll('.chefport-toast');
  existingToasts.forEach(toast => {
    toast.classList.remove('chefport-show');
    setTimeout(() => { toast.remove(); }, 400);
  });

  const toast = document.createElement('div');
  toast.className = `chefport-toast chefport-toast-${type}`;

  const icon = type === 'success' ? '✓' : type === 'info' ? '⚠' : '✗';
  
  toast.innerHTML = `
    <div class="chefport-icon-container">${icon}</div>
    <div class="chefport-content">
      <h4 class="chefport-title">${title}</h4>
      <p class="chefport-message">${message}</p>
    </div>
    <button class="chefport-close">&times;</button>
    <div class="chefport-progress">
      <div class="chefport-progress-fill" style="animation-duration: 5000ms;"></div>
    </div>
  `;

  document.body.appendChild(toast);

  // Trigger slide-in animation
  setTimeout(() => {
    toast.classList.add('chefport-show');
  }, 50);

  const closeToast = () => {
    toast.classList.remove('chefport-show');
    setTimeout(() => { toast.remove(); }, 400);
  };

  // Click to close
  toast.querySelector('.chefport-close').addEventListener('click', closeToast);

  // Auto close after 5 seconds
  setTimeout(closeToast, 5000);
}
