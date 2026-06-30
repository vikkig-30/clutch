/**
 * CLUTCH — Firebase Configuration Loader
 * Dynamically loads Firebase web configuration variables from the backend server.
 */

(async () => {
  try {
    const response = await fetch('/api/firebase-config');
    if (!response.ok) {
      throw new Error(`Failed to fetch Firebase config: HTTP ${response.status}`);
    }
    const config = await response.json();
    
    // Initialize Firebase client SDK
    firebase.initializeApp(config);
    window.db = firebase.firestore();
    window.auth = firebase.auth();
    window.storage = firebase.storage();
    window.googleProvider = new firebase.auth.GoogleAuthProvider();

    // Signal app.js that auth listeners can be safely initialized
    document.dispatchEvent(new Event('firebase-ready'));
  } catch (error) {
    console.error("Firebase dynamic initialization failed:", error);
    alert("Warning: CLUTCH could not initialize database connection. Please check your server environment.");
  }
})();
