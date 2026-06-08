# ChefPort 🍳

ChefPort is a lightweight, modern Google Chrome Extension (Manifest V3) that automatically detects your accepted **CodeChef** submissions and pushes them to your **GitHub** repository in real time. 

Never worry about manually copying and uploading your successful competitive programming solutions again!

---

## ✨ Features
- **Real-Time Detection**: Automatically monitors submission events on CodeChef and detects when a solution changes from "Running..." to a successful verdict.
- **Robust Code Extraction**: Leverages the Manifest V3 Scripting API to bypass Content Security Policies (CSP) and retrieve clean, un-wrapped code directly from the editor instance.
- **Smart Formatting**: Saves your solutions directly under `CodeChef/PROBLEM_CODE.extension` (e.g., `CodeChef/SUGARCANE.cpp`) mapping languages to their appropriate extensions automatically.
- **Duplicate Prevention**: Computes local hashes and queries existing files on GitHub to prevent duplicate commits for the same submission.
- **Premium UI/UX**: Features a dark-themed glassmorphic popup panel with status trackers and custom toast notifications directly on the CodeChef interface.

---

## 🚀 Installation

Since this is a custom extension, you can install it using Chrome's Developer Mode:

1. **Download the Code**: Clone this repository or download it as a ZIP file and extract it on your computer.
2. **Open Extensions Page**: Open Google Chrome and navigate to:
   ```text
   chrome://extensions/
   ```
3. **Enable Developer Mode**: Toggle the **Developer mode** switch in the top-right corner to **ON**.
4. **Load the Extension**: Click the **Load unpacked** button in the top-left corner.
5. **Select Folder**: Select the extracted `ChefPort` folder containing `manifest.json`.

---

## ⚙️ Configuration

Once loaded, you need to link the extension to your GitHub account:

1. **Generate a GitHub Personal Access Token (PAT)**:
   - Go to your GitHub account **Settings** > **Developer Settings** > **Personal Access Tokens** > **Tokens (classic)**.
   - Click **Generate new token (classic)**.
   - Give it a note (e.g., `ChefPort Extension`) and select the **`repo`** scope checkbox.
   - Click **Generate token** and copy the code immediately (e.g., `ghp_xxxxxxxxxxxx`).
2. **Configure Popup**:
   - Click the extension icon in your Chrome toolbar.
   - Paste your **Personal Access Token** into the input field.
   - Input your target repository path in **`owner/repo`** format (e.g., `octocat/my-codechef-solutions`).
   - Ensure **Auto-Push Solutions** is toggled ON.
   - *Note: Settings are saved automatically as you type!*

---

## 💻 Supported Languages
The extension automatically detects and handles extensions for:
- C++ / C
- Python (Python 3, Pyth)
- Java
- Kotlin
- Rust
- Go / Golang
- JavaScript / TypeScript
- C#
- Swift
- Ruby
- PHP
- Bash / Shell
- and many more...

---

## 🛡️ How It Works
1. **MutationObserver**: Monitors the DOM of the active CodeChef tab for submit triggers and result badge updates.
2. **Main World Execution**: Uses the background worker to execute a script directly in the page context (`MAIN` world) to access the underlying Monaco/Ace editor model.
3. **GitHub API**: Communicates with the GitHub API securely from the background service worker to fetch file status and submit the base64-encoded code payload.
