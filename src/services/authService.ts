// src/services/authService.ts
import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  signInWithPopup,
  type User,
} from "firebase/auth";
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
  // 1. Créer le compte dans Firebase Auth
  const resultat = await createUserWithEmailAndPassword(auth, email, password);
  const user = resultat.user;

  // 2. Enregistrer le nom dans le compte Auth (optionnel mais pratique)
  await updateProfile(user, { displayName: nom_complet });

  // 3. Créer le profil Firestore
  const profil: UserProfile = {
    uid: user.uid,
    role: "client",                  // une inscription crée toujours un client
    nom_complet,
    email,
    telephone,
    plaque_defaut: plaque_defaut.trim().toUpperCase(),
    kyc_statut: "non_soumis",        // pas encore de pièce d'identité envoyée
    kyc_document_base64: null,
    kyc_motif_refus: null,
    fcmToken: null,
    createdAt: Timestamp.now(),
  };
  await setDoc(doc(db, "Users", user.uid), profil);
  return profil;
}

export async function connecterUtilisateur(email: string, password: string): Promise<User> {
  const resultat = await signInWithEmailAndPassword(auth, email, password);
  return resultat.user;
}

export async function deconnecterUtilisateur(): Promise<void> {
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

export async function loginGoogle(): Promise<User> {
  // 1. Ouvrir la fenêtre Google et connecter l'utilisateur
  const resultat = await signInWithPopup(auth, googleProvider);
  const user = resultat.user;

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