// src/composables/useAuth.ts
// État réactif partagé : QUI est connecté et QUEL est son profil (rôle, kyc...).
import { ref, computed, watch } from "vue";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot, type Unsubscribe } from "firebase/firestore";
import { auth, db } from "@/firebase/config";
import type { UserProfile } from "@/types/parking";

// Déclarées EN DEHORS de useAuth() => partagées par toutes les pages.
const user = ref<User | null>(null);
const profile = ref<UserProfile | null>(null);
const authInitialisee = ref(false);              // Firebase a répondu au moins une fois
const profilChargePour = ref<string | null>(null); // uid dont le profil a été lu

let stopProfil: Unsubscribe | null = null;
let ecouteDemarree = false;

function demarrerEcoute() {
  if (ecouteDemarree) return;
  ecouteDemarree = true;

  onAuthStateChanged(auth, (firebaseUser) => {
    user.value = firebaseUser;
    authInitialisee.value = true;

    // Changement de compte / déconnexion : on arrête l'ancienne écoute
    if (stopProfil) {
      stopProfil();
      stopProfil = null;
    }
    profile.value = null;
    profilChargePour.value = null;

    if (!firebaseUser) return;

    // Écoute temps réel du profil (si le gestionnaire valide le KYC,
    // profile.kyc_statut change tout seul dans l'appli)
    const uid = firebaseUser.uid;
    stopProfil = onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        profile.value = snap.exists() ? (snap.data() as UserProfile) : null;
        profilChargePour.value = uid;
      },
      (err) => {
        console.error("Erreur lecture profil :", err);
        profile.value = null;
        profilChargePour.value = uid;
      }
    );
  });
}

// "Prêt" = on sait qui est connecté ET (personne n'est connecté OU son profil est lu)
const pret = computed(
  () =>
    authInitialisee.value &&
    (user.value === null || profilChargePour.value === user.value.uid)
);

// Utilisée par le routeur : attend que l'état soit prêt AVANT de décider où aller.
// Contrairement à l'ancienne version, elle attend à CHAQUE connexion, pas seulement au démarrage.
export function attendreAuth(): Promise<void> {
  demarrerEcoute();
  if (pret.value) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = watch(pret, (ok) => {
      if (ok) {
        stop();
        resolve();
      }
    });
  });
}

export function useAuth() {
  demarrerEcoute();

  const estConnecte = computed(() => user.value !== null);
  const role = computed(() => profile.value?.role ?? null);
  const estGestionnaire = computed(() => role.value === "gestionnaire");
  const estAdmin = computed(() => role.value === "admin");
  const kycValide = computed(() => profile.value?.kyc_statut === "valide");
  const loading = computed(() => !pret.value);

  return { user, profile, loading, estConnecte, role, estGestionnaire, estAdmin, kycValide };
}