// src/services/authService.ts
import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  type User,
} from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { auth, db, googleProvider } from "@/firebase/config";
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import type { UserProfile } from "@/types/parking";

export async function inscrireUtilisateur(
  email: string,
  password: string,
  nom_complet: string,
  plaque_defaut: string,
  telephone: string = ""
): Promise<UserProfile> {
 
  const resultat = await createUserWithEmailAndPassword(auth, email, password);
  const user = resultat.user;


  await updateProfile(user, { displayName: nom_complet });


  const profil: UserProfile = {
    uid: user.uid,
    role: "client",                
    nom_complet,
    email,
    telephone,
    plaque_defaut: plaque_defaut.trim().toUpperCase(),
    kyc_statut: "non_soumis",      
    kyc_document_base64: null,
    kyc_motif_refus: null,
    fcmToken: null,
    createdAt: Timestamp.now(),
  };
  await setDoc(doc(db, "users", user.uid), profil);
  return profil;
}

export async function connecterUtilisateur(email: string, password: string): Promise<User> {
  const resultat = await signInWithEmailAndPassword(auth, email, password);
  return resultat.user;
}

export async function deconnecterUtilisateur(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await FirebaseAuthentication.signOut();
    } catch (e) {
      console.warn("Déconnexion native :", e);
    }
  }
  await signOut(auth);
}

export async function reinitialiserMotDePasse(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email);
}

export function messageErreur(code: string): string {
  switch (code) {
    case "auth/email-already-in-use":
      return "Cette adresse e-mail est déjà utilisée.";
    case "auth/invalid-email":
      return "Adresse e-mail invalide.";
    case "auth/weak-password":
      return "Mot de passe trop faible (6 caractères minimum).";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "E-mail ou mot de passe incorrect.";
    case "auth/too-many-requests":
      return "Trop de tentatives. Réessaie dans quelques minutes.";
    case "auth/operation-not-allowed":
      return "Cette méthode de connexion n'est pas activée dans Firebase.";
    case "auth/network-request-failed":
      return "Problème de connexion Internet.";
    default:
      return "Une erreur est survenue. Réessaie.";
  }
}

async function connexionGoogle(): Promise<User> {
  if (Capacitor.isNativePlatform()) {
    const resultat = await FirebaseAuthentication.signInWithGoogle();
    const idToken = resultat.credential?.idToken;
    if (!idToken) throw new Error("Connexion Google annulée ou jeton manquant.");
    const credential = GoogleAuthProvider.credential(idToken);
    return (await signInWithCredential(auth, credential)).user;
  }
  return (await signInWithPopup(auth, googleProvider)).user;
}

export async function loginGoogle(): Promise<User> {
  // 1. Connecter l'utilisateur avec Google
  const user = await connexionGoogle();

  // 2. Vérifier si son profil existe déjà dans Firestore
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);

  // 3. Première connexion : créer le profil
  if (!snap.exists()) {
    const profil: UserProfile = {
      uid: user.uid,
      role: "client",
      nom_complet: user.displayName ?? "",
      email: user.email ?? "",
      telephone: user.phoneNumber ?? "",
      plaque_defaut: "",             // Google ne la connaît pas : à compléter dans le profil
      kyc_statut: "non_soumis",
      kyc_document_base64: null,
      kyc_motif_refus: null,
      fcmToken: null,
      createdAt: Timestamp.now(),
    };
    await setDoc(ref, profil);
  }

  return user;
}