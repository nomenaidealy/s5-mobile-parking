<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button default-href="/client/places" />
        </ion-buttons>
        <ion-title>Réserver</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div v-if="chargementPlace" class="vide">
        <ion-spinner />
      </div>

      <div v-else-if="!place || place.statut !== 'libre'" class="vide">
        <p>Place plus disponible.</p>
        <ion-button fill="outline" @click="router.replace('/client/places')">Autres places</ion-button>
      </div>

      <template v-else>
        <div class="carte">
          <p class="titre-place">Place {{ place.numero }}</p>
          <p class="aide">{{ place.zone }} · {{ tarifTexte }}</p>
        </div>

        <form @submit.prevent="confirmer">
          <ion-input
            v-model="dateArrivee"
            type="datetime-local"
            :min="dateMin"
            :max="dateMax"
            label="Arrivée"
            label-placement="stacked"
            fill="outline"
            class="champ"
          />
          <ion-input
            v-model="dateDepart"
            type="datetime-local"
            :min="dateArrivee"
            label="Départ"
            label-placement="stacked"
            fill="outline"
            class="champ"
          />
          <ion-input
            v-model="plaque"
            label="Plaque"
            label-placement="stacked"
            fill="outline"
            placeholder="1234 TBA"
            class="champ"
          />

          <div class="carte centre">
            <template v-if="dureeHeures > 0">
              <p class="aide">Estimation · {{ dureeTexte }}</p>
              <p class="montant">{{ formatTarif(prixEstime) }}</p>
              <p v-if="place.tarif_horaire > 0" class="aide">{{ resumerRegles(reglesPlace) }}</p>
            </template>
            <ion-text v-else color="danger"><p>Le départ doit suivre l'arrivée.</p></ion-text>
          </div>

          <div class="carte">
            <div class="ligne">
              <span>Pièce d'identité</span>
              <KycStatusBadge :statut="profile?.kyc_statut" />
            </div>
            <ion-text color="danger" v-if="profile?.kyc_statut === 'refuse' && profile?.kyc_motif_refus">
              <p>{{ profile.kyc_motif_refus }}</p>
            </ion-text>
            <p v-if="profile?.kyc_statut === 'en_attente'" class="aide">Accès au parking après validation.</p>
            <ion-button
              v-if="doitEnvoyerPiece"
              expand="block"
              fill="outline"
              :disabled="envoiPiece"
              @click="ajouterPiece"
            >
              <ion-spinner v-if="envoiPiece" name="crescent" />
              <span v-else>{{ profile?.kyc_statut === "refuse" ? "Renvoyer ma pièce" : "Ajouter ma pièce" }}</span>
            </ion-button>
          </div>

          <ion-text color="warning" v-if="limiteAtteinte">
            <p v-if="profile?.kyc_statut === 'valide'">Limite de {{ limite }} réservations en cours atteinte.</p>
            <p v-else>1 réservation à la fois tant que votre pièce n'est pas validée.</p>
          </ion-text>
          <ion-text color="danger" v-if="erreur"><p>{{ erreur }}</p></ion-text>

          <ion-button type="submit" expand="block" :disabled="chargement || doitEnvoyerPiece || limiteAtteinte">
            <ion-spinner v-if="chargement" name="crescent" />
            <span v-else>Confirmer</span>
          </ion-button>
        </form>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
  IonInput, IonButton, IonText, IonSpinner,
} from "@ionic/vue";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/firebase/config";
import { useAuth } from "@/composables/useAuth";
import { choisirEtCompresserImage } from "@/services/imageService";
import { envoyerPieceIdentite, reserverPlace } from "@/services/clientService";
import KycStatusBadge from "@/components/KycStatusBadge.vue";
import type { ParkingPlace } from "@/types/parking";
import { limiteReservations, RESERVATION_MAX_AVANCE_H } from "@/config/reglesParking";
import { estimerPrix, reglesDeZone, resumerRegles } from "@/utils/tarification";
import { formatTarif } from "@/utils/format";
import { useTarification } from "@/composables/useTarification";

const route = useRoute();
const router = useRouter();
const { user, profile } = useAuth();

// ---------- 1. La place (lue une seule fois) ----------
const placeId = route.params.placeId as string;
const place = ref<ParkingPlace | null>(null);
const chargementPlace = ref(true);

onMounted(async () => {
  try {
    const snap = await getDoc(doc(db, "places", placeId));
    place.value = snap.exists() ? ({ id: snap.id, ...snap.data() } as ParkingPlace) : null;
  } catch (e) {
    console.error(e);
    place.value = null;
  } finally {
    chargementPlace.value = false;
  }
});

const tarifTexte = computed(() =>
  !place.value || place.value.tarif_horaire === 0
    ? "Gratuit"
    : `${place.value.tarif_horaire.toLocaleString("fr-FR")} Ar / h`
);

// ---------- 2. Les champs du formulaire ----------
// Format attendu par datetime-local : "2026-12-03T14:30" (heure locale)
function versDatetimeLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const dateMin = versDatetimeLocal(new Date()); // pas de date passée
const dateMax = versDatetimeLocal(new Date(Date.now() + RESERVATION_MAX_AVANCE_H * 3600000));
const dateArrivee = ref(versDatetimeLocal(new Date(Date.now() + 60 * 60 * 1000))); // dans 1 h par défaut

// Départ par défaut : 2 h après l'arrivée
const dateDepart = ref(versDatetimeLocal(new Date(Date.now() + 3 * 60 * 60 * 1000)));

// Quand l'arrivée change, le départ suit en gardant la même durée
watch(dateArrivee, (nouvelle, ancienne) => {
  const n = new Date(nouvelle).getTime();
  const a = new Date(ancienne).getTime();
  const d = new Date(dateDepart.value).getTime();
  if (isNaN(n) || isNaN(a) || isNaN(d)) return;
  const ecart = d > a ? d - a : 2 * 3600000; // 2 h par défaut si l'ancien départ était incohérent
  dateDepart.value = versDatetimeLocal(new Date(n + ecart));
});

// Durée calculée en heures (arrondie à l'heure supérieure, comme le tarif)
const dureeHeures = computed(() => {
  const debut = new Date(dateArrivee.value).getTime();
  const fin = new Date(dateDepart.value).getTime();
  if (isNaN(debut) || isNaN(fin) || fin <= debut) return 0;
  return Math.ceil((fin - debut) / 3600000);
});

// Texte lisible : "5 h", "2 j 3 h"...
const dureeTexte = computed(() => {
  const j = Math.floor(dureeHeures.value / 24);
  const h = dureeHeures.value % 24;
  if (j === 0) return `${h} h`;
  return h === 0 ? `${j} j` : `${j} j ${h} h`;
});

const plaque = ref("");
// Pré-remplir la plaque dès que le profil est chargé (sans écraser une saisie)
watch(
  profile,
  (p) => {
    if (p && !plaque.value) plaque.value = p.plaque_defaut ?? "";
  },
  { immediate: true }
);

const { zones } = useTarification();

const reglesPlace = computed(() => {
  const p = place.value;
  if (!p) return reglesDeZone(zones.value, "Sous-sol");
  return { ...reglesDeZone(zones.value, p.zone), tarif_horaire: p.tarif_horaire };
});

const prixEstime = computed(() => (place.value ? estimerPrix(dureeHeures.value, reglesPlace.value) : 0));

const limite = computed(() => limiteReservations(profile.value?.kyc_statut));

const limiteAtteinte = computed(
  () => (profile.value?.reservations_actives?.length ?? 0) >= limite.value
);

// ---------- 3. Pièce d'identité ----------
const doitEnvoyerPiece = computed(
  () => profile.value?.kyc_statut === "non_soumis" || profile.value?.kyc_statut === "refuse"
);
const envoiPiece = ref(false);

async function ajouterPiece() {
  erreur.value = "";
  if (!user.value) return;
  envoiPiece.value = true;
  try {
    const image = await choisirEtCompresserImage();
    if (!image) return; // annulé
    await envoyerPieceIdentite(user.value.uid, image);
    // useAuth (temps réel) met à jour le badge tout seul
  } catch (e) {
    console.error(e);
    erreur.value = "Envoi impossible, réessayez.";
  } finally {
    envoiPiece.value = false;
  }
}

// ---------- 4. Validation + enregistrement ----------
const chargement = ref(false);
const erreur = ref("");

async function confirmer() {
  erreur.value = "";

  if (!profile.value || !place.value) return;

  // Vérifications
  if (!dateArrivee.value) {
    erreur.value = "Choisis une date et une heure d'arrivée.";
    return;
  }
  const date = new Date(dateArrivee.value);
  if (isNaN(date.getTime()) || date.getTime() < Date.now() - 60 * 1000) {
    erreur.value = "La date d'arrivée doit être dans le futur.";
    return;
  }
  if (date.getTime() > Date.now() + RESERVATION_MAX_AVANCE_H * 3600000) {
    erreur.value = `On ne peut pas réserver plus de ${RESERVATION_MAX_AVANCE_H} h à l'avance.`;
    return;
  }
  if (dureeHeures.value <= 0) {
    erreur.value = "La date de départ doit être après la date d'arrivée.";
    return;
  }
  if (!plaque.value.trim()) {
    erreur.value = "La plaque d'immatriculation est obligatoire.";
    return;
  }
  if (doitEnvoyerPiece.value) {
    erreur.value = "Ajoute d'abord ta pièce d'identité.";
    return;
  }

  chargement.value = true;
  try {
    const reservationId = await reserverPlace(
      profile.value,
      placeId,
      date,
      dureeHeures.value,
      plaque.value
    );
    router.replace(`/client/reservation/${reservationId}`);
  } catch (e) {
    console.error(e);
    const message = e instanceof Error ? e.message : "";
    if (message === "TARIFICATION_ABSENTE") {
      erreur.value = "Réservations pas encore ouvertes.";
    } else if (message === "LIMITE_RESERVATIONS") {
      erreur.value = "Limite de réservations en cours atteinte.";
    } else if (message === "PLACE_DEJA_PRISE") {
      erreur.value = "Place réservée entre-temps.";
    } else if (message === "TROP_EN_AVANCE") {
      erreur.value = `On ne peut pas réserver plus de ${RESERVATION_MAX_AVANCE_H} h à l'avance.`;
    } else if (message === "DUREE_INVALIDE") {
      erreur.value = "La durée de stationnement est invalide.";
    } else if (message === "PLACE_INTROUVABLE") {
      erreur.value = "Cette place n'existe plus.";
    } else {
      erreur.value = "La réservation a échoué. Réessaie.";
    }
  } finally {
    chargement.value = false;
  }
}
</script>

<style scoped>
.titre-place {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
}
.aide {
  margin: 4px 0;
}
.ligne {
  margin-bottom: 8px;
}
</style>