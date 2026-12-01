// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyADMakZ-LcVY7mKiLSb3sSJZ4eASuWGpC8",
  authDomain: "parking-hotel-b00ca.firebaseapp.com",
  projectId: "parking-hotel-b00ca",
  storageBucket: "parking-hotel-b00ca.firebasestorage.app",
  messagingSenderId: "212257237726",
  appId: "1:212257237726:web:c1cdaa13508f1c7d99704f",
  measurementId: "G-74SNERHP05"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const storage = getStorage(app);
