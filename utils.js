/**
 * ChefPort Extension Utilities
 * Shared helper functions for content script and background worker.
 */

const ChefPortUtils = {
  /**
   * Maps a CodeChef language string to a standard file extension.
   * @param {string} lang - The language string (e.g., "C++17", "PYTH 3", "JAVA")
   * @returns {string} The file extension (e.g., "cpp", "py", "java")
   */
  getLanguageExtension(lang) {
    if (!lang) return 'txt';
    
    const normalized = lang.toLowerCase().trim();
    
    // Check common patterns
    if (normalized.includes('c++') || normalized.includes('g++') || normalized.includes('cpp')) {
      return 'cpp';
    }
    if (normalized === 'c' || normalized.includes('gcc') || normalized.includes('clang')) {
      return 'c';
    }
    if (normalized.includes('pyth') || normalized.includes('python')) {
      return 'py';
    }
    if (normalized.includes('java')) {
      return 'java';
    }
    if (normalized.includes('kotlin') || normalized.includes('kt')) {
      return 'kt';
    }
    if (normalized.includes('rust') || normalized.includes('rs')) {
      return 'rs';
    }
    if (normalized.includes('go') || normalized.includes('golang')) {
      return 'go';
    }
    if (normalized.includes('javascript') || normalized.includes('node') || normalized === 'js') {
      return 'js';
    }
    if (normalized.includes('typescript') || normalized === 'ts') {
      return 'ts';
    }
    if (normalized.includes('c#') || normalized === 'csharp' || normalized === 'cs') {
      return 'cs';
    }
    if (normalized.includes('ruby') || normalized === 'rb') {
      return 'rb';
    }
    if (normalized.includes('php')) {
      return 'php';
    }
    if (normalized.includes('swift')) {
      return 'swift';
    }
    if (normalized.includes('scala')) {
      return 'scala';
    }
    if (normalized.includes('haskell') || normalized === 'hs') {
      return 'hs';
    }
    if (normalized.includes('perl') || normalized === 'pl') {
      return 'pl';
    }
    if (normalized.includes('bash') || normalized.includes('sh') || normalized === 'shell') {
      return 'sh';
    }
    if (normalized.includes('pascal') || normalized === 'pas') {
      return 'pas';
    }
    if (normalized.includes('ocaml') || normalized === 'ml') {
      return 'ml';
    }
    if (normalized.includes('f#') || normalized === 'fs') {
      return 'fs';
    }
    if (normalized.includes('clojure') || normalized === 'clj') {
      return 'clj';
    }
    if (normalized.includes('lua')) {
      return 'lua';
    }
    if (normalized.includes('r ')) {
      return 'r';
    }
    if (normalized.includes('sql')) {
      return 'sql';
    }
    
    // Default fallback
    return 'txt';
  },

  /**
   * Generates the GitHub file path for a submission.
   * Format: CodeChef/<problem-code>.<ext>
   * @param {string} problemCode - The CodeChef problem code
   * @param {string} language - The language used (e.g., "C++17")
   * @returns {string} The structured repository path
   */
  getRepoPath(problemCode, language) {
    const cleanProblemCode = problemCode.trim().toUpperCase();
    const ext = this.getLanguageExtension(language);
    return `CodeChef/${cleanProblemCode}.${ext}`;
  },

  /**
   * Generates a unique key for duplicate detection.
   * @param {string} problemCode 
   * @param {string} code 
   * @returns {string} Unique hash key
   */
  getSubmissionHash(problemCode, code) {
    if (!code) return '';
    // Simple fast hash of code content
    let hash = 0;
    const cleanCode = code.trim();
    for (let i = 0; i < cleanCode.length; i++) {
      const char = cleanCode.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0; // Convert to 32bit integer
    }
    return `${problemCode.toUpperCase()}_${hash}`;
  }
};

// Export for ES modules if needed in other contexts, but keep standard assignment for Web Worker scripts.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ChefPortUtils;
}
