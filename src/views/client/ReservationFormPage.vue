<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button default-href="/client/places" />
        </ion-buttons>
        <ion-title>Réserver une place</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <!-- Chargement de la place -->
      <div v-if="chargementPlace" class="centre">
        <ion-spinner />
      </div>

      <!-- Place introuvable ou plus libre -->
      <div v-else-if="!place || place.statut !== 'libre'" class="centre">
        <p>Cette place n'est plus disponible.</p>
        <ion-button fill="outline" @click="router.replace('/client/places')">
          Voir les autres places
        </ion-button>
      </div>

      <template v-else>
        <!-- 1. Résumé de la place -->
        <ion-card class="resume">
          <ion-card-header>
            <ion-card-title>Place {{ place.numero }}</ion-card-title>
            <ion-card-subtitle>{{ place.zone }} · {{ tarifTexte }}</ion-card-subtitle>
          </ion-card-header>
        </ion-card>

        <!-- 2. Formulaire -->
        <form @submit.prevent="confirmer">
          <ion-input
            v-model="dateArrivee"
            type="datetime-local"
            :min="dateMin"
            :max="dateMax"
            label="Date et heure d'arrivée"
            label-placement="stacked"
            fill="outline"
            class="champ"
          />

          <ion-input
            v-model="dateDepart"
            type="datetime-local"
            :min="dateArrivee"
            label="Date et heure de départ prévue"
            label-placement="stacked"
            fill="outline"
            class="champ"
            />

            <p class="estimation" v-if="dureeHeures > 0">
            Durée : <strong>{{ dureeTexte }}</strong>
            </p>
            <p class="estimation" v-else>
              <ion-text color="danger">Le départ doit être après l'arrivée.</ion-text>
            </p>

         
          <ion-input
            v-model="plaque"
            label="Plaque d'immatriculation"
            label-placement="stacked"
            fill="outline"
            placeholder="ex : 1234 TBA"
            class="champ"
          />

          <p class="estimation" v-if="place.tarif_horaire > 0">
            Prix estimé : <strong>{{ prixEstime.toLocaleString("fr-FR") }} Ar</strong>
          </p>

          <!-- 3. Pièce d'identité -->
          <ion-card class="kyc">
            <ion-card-header>
              <ion-card-subtitle>Pièce d'identité</ion-card-subtitle>
            </ion-card-header>
            <ion-card-content>
              <KycStatusBadge :statut="profile?.kyc_statut" />

              <ion-text color="danger" v-if="profile?.kyc_statut === 'refuse' && profile?.kyc_motif_refus">
                <p>Motif du refus : {{ profile.kyc_motif_refus }}</p>
              </ion-text>

              <p v-if="profile?.kyc_statut === 'en_attente'" class="aide">
                Vous pouvez réserver. L'accès au parking sera autorisé une fois votre pièce validée.
              </p>

              <template v-if="doitEnvoyerPiece">
                <p class="aide">Ajoutez la photo de votre CIN ou permis pour pouvoir réserver.</p>
                <ion-button expand="block" fill="outline" :disabled="envoiPiece" @click="ajouterPiece">
                  <ion-spinner v-if="envoiPiece" name="crescent" />
                  <span v-else>
                    {{ profile?.kyc_statut === "refuse" ? "Envoyer une nouvelle pièce" : "Ajouter ma pièce d'identité" }}
                  </span>
                </ion-button>
              </template>
            </ion-card-content>
          </ion-card>

          <!-- Messages -->
          <ion-text color="danger" v-if="erreur"><p>{{ erreur }}</p></ion-text>

          <!-- 4. Validation -->
          <ion-button type="submit" expand="block" :disabled="chargement || doitEnvoyerPiece">
            <ion-spinner v-if="chargement" name="crescent" />
            <span v-else>Confirmer la réservation</span>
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
  IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent,
  IonInput, IonSelect, IonSelectOption, IonButton, IonText, IonSpinner,
} from "@ionic/vue";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/firebase/config";
import { useAuth } from "@/composables/useAuth";
import { choisirEtCompresserImage } from "@/services/imageService";
import { envoyerPieceIdentite, reserverPlace } from "@/services/clientService";
import KycStatusBadge from "@/components/KycStatusBadge.vue";
import type { ParkingPlace } from "@/types/parking";
import { RESERVATION_MAX_AVANCE_H } from "@/config/reglesParking";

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

const prixEstime = computed(() => (place.value ? place.value.tarif_horaire * dureeHeures.value : 0));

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
    erreur.value = "Impossible d'envoyer la pièce d'identité. Réessaie.";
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
    if (message === "PLACE_DEJA_PRISE") {
      erreur.value = "Désolé, cette place vient d'être réservée par quelqu'un d'autre.";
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
.centre {
  text-align: center;
  margin-top: 40px;
}
.resume {
  margin: 0 0 16px;
}
.champ {
  margin-bottom: 14px;
}
.estimation {
  margin: 4px 0 16px;
  font-size: 15px;
}
.kyc {
  margin: 0 0 16px;
}
.aide {
  font-size: 13px;
  color: var(--ion-color-medium);
  margin: 8px 0;
}
</style>