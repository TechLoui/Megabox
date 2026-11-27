import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, getIdTokenResult, signOut } from 'firebase/auth';
import { signInClient } from './client-login.js';

window.MegaboxClientAuth = Object.freeze({
  signIn(options) {
    return signInClient(options, {
      firebase: { initializeApp, getApp, getApps, getAuth, signInWithEmailAndPassword, getIdTokenResult, signOut },
      request: window.fetch.bind(window),
      storage: { setItem(key, value) { window.localStorage.setItem(key, value); } },
    });
  },
});
