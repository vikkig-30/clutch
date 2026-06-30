/**
 * CLUTCH — Firebase Configuration Template
 * Copy this file to firebase.js and replace the values with your Firebase Web SDK config:
 *
 * cp js/firebase.example.js js/firebase.js
 *
 * Find these values in:
 * Firebase Console → Project Settings → Web App Config
 */

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
window.db = firebase.firestore();
window.auth = firebase.auth();
window.googleProvider = new firebase.auth.GoogleAuthProvider();
