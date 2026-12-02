// src/composables/useAuth.ts
// État réactif partagé : QUI est connecté et QUEL est son profil (rôle, kyc...).
import { ref, computed } from "vue";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot, type Unsubscribe } from "firebase/firestore";
import { auth, db } from "@/firebase/config";
import type { UserProfile } from "@/types/parking";

// Ces variables sont déclarées EN DEHORS de la fonction useAuth()
// => elles sont partagées par toutes les pages (une seule copie dans l'appli).
const user = ref<User | null>(null);
const profile = ref<UserProfile | null>(null);
const loading = ref(true);

let stopProfil: Unsubscribe | null = null;
let authPrete: Promise<void> | null = null;

// Démarre l'écoute Firebase une seule fois.
// La promesse se résout quand on connaît l'utilisateur ET son profil.
function demarrerEcoute(): Promise<void> {
  if (authPrete) return authPrete;

  authPrete = new Promise<void>((resolve) => {
    onAuthStateChanged(auth, (firebaseUser) => {
      user.value = firebaseUser;

      // On arrête l'écoute de l'ancien profil (changement de compte / déconnexion)
      if (stopProfil) {
        stopProfil();
        stopProfil = null;
      }

      if (!firebaseUser) {
        profile.value = null;
        loading.value = false;
        resolve();
        return;
      }

      // Écoute temps réel du profil : si le gestionnaire valide le KYC,
      // profile.kyc_statut change tout seul dans l'appli.
      stopProfil = onSnapshot(
        doc(db, "users", firebaseUser.uid),
        (snap) => {
          profile.value = snap.exists() ? (snap.data() as UserProfile) : null;
          loading.value = false;
          resolve();
        },
        (err) => {
          console.error("Erreur lecture profil :", err);
          profile.value = null;
          loading.value = false;
          resolve();
        }
      );
    });
  });

  return authPrete;
}

// Utilisée par le routeur : attendre de savoir qui est connecté avant de décider.
export function attendreAuth(): Promise<void> {
  return demarrerEcoute();
}

export function useAuth() {
  demarrerEcoute();

  const estConnecte = computed(() => user.value !== null);
  const role = computed(() => profile.value?.role ?? null);
  const estGestionnaire = computed(() => role.value === "gestionnaire");
  const kycValide = computed(() => profile.value?.kyc_statut === "valide");

  return { user, profile, loading, estConnecte, role, estGestionnaire, kycValide };
}