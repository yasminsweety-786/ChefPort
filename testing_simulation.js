/**
 * ChefPort Extension - Browser Console Simulation Script
 * 
 * Instructions:
 * 1. Open CodeChef (e.g., https://www.codechef.com/problems/FLOW001) in Chrome with ChefPort loaded.
 * 2. Configure ChefPort via the popup (set dummy/real token, repo, and toggle auto-push ON).
 * 3. Open Chrome DevTools Console (F12).
 * 4. Paste and execute this entire script in the console.
 * 5. Run: `ChefPortSimulate.accepted()` to test a successful push.
 *    Run: `ChefPortSimulate.wrongAnswer()` to test a skipped push.
 */

const ChefPortSimulate = {
  /**
   * Helper to ensure basic editor structure exists so code extraction doesn't crash
   */
  ensureEditorStructure() {
    // Check if an ace editor exists. If not, create a mock one.
    let aceEditor = document.querySelector('.ace_editor');
    if (!aceEditor) {
      console.log('Simulation: Mocking Ace Editor DOM container...');
      aceEditor = document.createElement('div');
      aceEditor.className = 'ace_editor';
      document.body.appendChild(aceEditor);
    }
    
    // Add mock lines inside editor
    if (aceEditor.querySelectorAll('.ace_line').length === 0) {
      const line1 = document.createElement('div');
      line1.className = 'ace_line';
      line1.textContent = '#include <iostream>';
      
      const line2 = document.createElement('div');
      line2.className = 'ace_line';
      line2.textContent = 'using namespace std;';
      
      const line3 = document.createElement('div');
      line3.className = 'ace_line';
      line3.textContent = 'int main() { cout << "Hello CodeChef!" << endl; return 0; }';
      
      aceEditor.appendChild(line1);
      aceEditor.appendChild(line2);
      aceEditor.appendChild(line3);
    }

    // Ensure a status message box inside a mock dialog exists
    let dialog = document.querySelector('[role="dialog"]');
    if (!dialog) {
      console.log('Simulation: Creating Mock Dialog container...');
      dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      dialog.className = 'mock-dialog';
      document.body.appendChild(dialog);
    }
    
    let statusMsg = dialog.querySelector('.status-message');
    if (!statusMsg) {
      statusMsg = document.createElement('div');
      statusMsg.className = 'status-message';
      dialog.appendChild(statusMsg);
    }
    
    return { aceEditor, statusMsg };
  },

  /**
   * Simulate a submit click
   */
  clickSubmit() {
    console.log('Simulation: Simulating click on "Submit" button...');
    const fakeEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      view: window
    });
    
    // Create a temporary button to dispatch event
    const button = document.createElement('button');
    button.textContent = 'Submit';
    document.body.appendChild(button);
    button.dispatchEvent(fakeEvent);
    button.remove();
  },

  /**
   * Simulates an "Accepted" (Correct Answer) submission result
   */
  accepted() {
    const { statusMsg } = this.ensureEditorStructure();
    
    // 1. Fire submit click to trigger monitoring
    this.clickSubmit();
    
    // 2. Set status to Running first
    console.log('Simulation: Setting status to "Running..."');
    statusMsg.textContent = 'Running...';
    
    // 3. Transition status to "Correct Answer" after a small delay (1 second)
    setTimeout(() => {
      console.log('Simulation: Transitioning status to "Correct Answer" (Accepted)');
      statusMsg.textContent = 'Correct Answer';
    }, 1000);
  },

  /**
   * Simulates a "Wrong Answer" submission result
   */
  wrongAnswer() {
    const { statusMsg } = this.ensureEditorStructure();
    
    // 1. Fire submit click to trigger monitoring
    this.clickSubmit();
    
    // 2. Set status to Running first
    console.log('Simulation: Setting status to "Running..."');
    statusMsg.textContent = 'Running...';
    
    // 3. Transition status to "Wrong Answer" after a small delay (1 second)
    setTimeout(() => {
      console.log('Simulation: Transitioning status to "Wrong Answer"');
      statusMsg.textContent = 'Wrong Answer';
    }, 1000);
  }
};

console.log('ChefPort Simulation script injected.');
console.log('To run, call:');
console.log('  ChefPortSimulate.accepted()     <-- Test Accepted push');
console.log('  ChefPortSimulate.wrongAnswer()  <-- Test Rejected skip');
