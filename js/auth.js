/**
 * CLUTCH — Firebase Auth & User Actions Module
 */

const Auth = {
  signInWithGoogle() {
    if (!window.auth || !window.googleProvider) {
      alert("Firebase is not initialized. Please verify your firebaseConfig values in js/firebase.js.");
      return Promise.reject("Firebase not initialized");
    }
    // Request Google Calendar OAuth scopes to sync study sessions
    window.googleProvider.addScope('https://www.googleapis.com/auth/calendar.events');
    
    return window.auth.signInWithPopup(window.googleProvider)
      .then(result => {
        const token = result.credential?.accessToken;
        if (token && window.StorageManager) {
          window.StorageManager.setGoogleToken(token);
        }
        return result.user;
      })
      .catch(error => {
        console.error("Sign in failed:", error);
        alert("Sign in failed: " + error.message);
        throw error;
      });
  },

  signOut() {
    if (!window.auth) return Promise.resolve();
    return window.auth.signOut().then(() => {
      // Clear user storage cache completely
      if (window.StorageManager) {
        window.StorageManager.clearLocal();
      }
      window.location.reload();
    });
  },

  listenAuthState(onUser, onNoUser) {
    if (!window.auth) return;
    window.auth.onAuthStateChanged(async (user) => {
      if (user) {
        // Set user context
        if (window.StorageManager) {
          window.StorageManager.setUserId(user.uid);
          
          // Pre-fill user profile fields dynamically if name is blank
          const currentProfile = window.StorageManager.getProfile();
          if (!currentProfile.name) {
            window.StorageManager.setProfile({
              name: user.displayName || "",
              college: currentProfile.college || "",
              year: currentProfile.year || "2",
              field: currentProfile.field || ""
            });
          }
          
          // Pre-sync tasks in background
          try {
            await window.StorageManager.loadFromFirestore();
          } catch (e) {
            console.error("Firestore sync error:", e);
          }
        }
        onUser(user);
      } else {
        if (window.StorageManager) {
          window.StorageManager.clearLocal();
        }
        onNoUser();
      }
    });
  }
};

window.Auth = Auth;
