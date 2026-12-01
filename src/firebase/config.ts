import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAbpspccFYwG4fpqm7PHmSC1wvH-WPlQ2s",
  authDomain: "echange-troc.firebaseapp.com",
  projectId: "echange-troc",
  storageBucket: "echange-troc.firebasestorage.app",
  messagingSenderId: "286365095848",
  appId: "1:286365095848:web:6aec1a0209de628f11ef9d",
  measurementId: "G-CSWH9PM28N"
};

const app = initializeApp(firebaseConfig);

export const analytics = getAnalytics(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const storage = getStorage(app);