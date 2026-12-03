<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button default-href="/client/reservations" />
        </ion-buttons>
        <ion-title>Ma réservation</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <!-- Chargement / introuvable -->
      <div v-if="loading" class="centre">
        <ion-spinner />
      </div>
      <div v-else-if="!reservation" class="centre">
        <p>Réservation introuvable.</p>
        <ion-button fill="outline" router-link="/client/reservations">Mes réservations</ion-button>
      </div>

      <template v-else>
        <!-- En-tête : place + statut -->
        <div class="entete">
          <p class="libelle">Place</p>
          <h1 class="numero">{{ reservation.place_numero }}</h1>
          <ReservationStatusBadge :statut="reservation.statut" />
        </div>

        <!-- RESERVEE : le QR Code à présenter à l'entrée -->
        <ion-card v-if="reservation.statut === 'reservee'" class="carte-qr">
          <ion-card-content>
            <img v-if="qrImage" :src="qrImage" alt="QR Code d'accès" class="qr" />
            <ion-spinner v-else />
            <p class="aide">Présentez ce QR Code au gestionnaire à l'entrée du parking.</p>
            <p class="aide">
              Entrée possible entre <strong>{{ heureDebutEntree }}</strong> et
              <strong>{{ heureLimite }}</strong>. Passé ce délai, la réservation expire.
            </p>
            <p class="ref">Réf. {{ reservation.id }}</p>
          </ion-card-content>
        </ion-card>

        <!-- Avertissement si l'identité n'est pas encore validée -->
        <ion-text
          v-if="reservation.statut === 'reservee' && profile?.kyc_statut !== 'valide'"
          color="warning"
        >
          <p class="centre-texte">
            ⚠️ Votre pièce d'identité n'est pas encore validée : l'entrée sera refusée tant
            qu'elle n'est pas approuvée.
          </p>
        </ion-text>

        <!-- EN COURS : chronomètre temps réel -->
        <ion-card v-if="reservation.statut === 'en_cours'" class="carte-chrono">
          <ion-card-content>
            <p class="libelle">Stationnement en cours depuis</p>
            <p class="chrono">{{ chrono }}</p>
            <p class="aide">Entrée : {{ formatDateTime(reservation.heure_entree_reelle) }}</p>
          </ion-card-content>
        </ion-card>

        <!-- TERMINEE : montant -->
        <ion-card v-if="reservation.statut === 'terminee'" class="carte-montant">
          <ion-card-content>
            <p class="libelle">Montant total</p>
            <p class="montant">{{ formatTarif(reservation.montant_total) }}</p>
            <p class="aide">
              Du {{ formatDateTime(reservation.heure_entree_reelle) }}<br />
              au {{ formatDateTime(reservation.heure_sortie_reelle) }}
            </p>
          </ion-card-content>
        </ion-card>

        <!-- EXPIREE : explication -->
        <ion-card v-if="reservation.statut === 'expiree'">
          <ion-card-content>
            <ion-text color="warning">
              <p>
                Vous ne vous êtes pas présenté avant {{ heureLimite }}. La réservation a expiré et la
                place a été libérée.
              </p>
            </ion-text>
          </ion-card-content>
        </ion-card>

        <!-- Détails -->
        <ion-list lines="full" class="details">
          <ion-item>
            <ion-label>Arrivée prévue</ion-label>
            <ion-note slot="end">{{ formatDateTime(reservation.date_debut_prevue) }}</ion-note>
          </ion-item>
          <ion-item>
            <ion-label>Durée prévue</ion-label>
            <ion-note slot="end">{{ formatDureePrevue(reservation.duree_prevue_heures) }}</ion-note>
          </ion-item>
          <ion-item>
            <ion-label>Véhicule</ion-label>
            <ion-note slot="end">{{ reservation.plaque_vehicule }}</ion-note>
          </ion-item>
        </ion-list>

        <ion-text color="danger" v-if="erreur"><p>{{ erreur }}</p></ion-text>

        <!-- RESERVEE : bouton d'annulation -->
        <ion-button
          v-if="reservation.statut === 'reservee'"
          expand="block"
          color="danger"
          fill="outline"
          :disabled="annulation"
          @click="confirmerAnnulation"
        >
          <ion-spinner v-if="annulation" name="crescent" />
          <span v-else>Annuler la réservation</span>
        </ion-button>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
  IonCard, IonCardContent, IonList, IonItem, IonLabel, IonNote,
  IonButton, IonSpinner, IonText, alertController,
} from "@ionic/vue";
import { doc, onSnapshot } from "firebase/firestore";
import QRCode from "qrcode";
import { db } from "@/firebase/config";
import { useAuth } from "@/composables/useAuth";
import { annulerReservation } from "@/services/clientService";
import ReservationStatusBadge from "@/components/ReservationStatusBadge.vue";
import { formatDateTime, formatDuration, formatDureePrevue, formatTarif } from "@/utils/format";
import type { Reservation } from "@/types/parking";
import { debutFenetreEntree, finFenetreEntree } from "@/config/reglesParking";

const route = useRoute();
const { profile } = useAuth();

// ---------- 1. La réservation en temps réel ----------
const reservationId = route.params.id as string;
const reservation = ref<Reservation | null>(null);
const loading = ref(true);
const erreur = ref("");

// Temps réel : quand le gestionnaire scanne, le statut passe à 'en_cours' tout seul
const stopReservation = onSnapshot(
  doc(db, "reservations", reservationId),
  (snap) => {
    reservation.value = snap.exists() ? ({ id: snap.id, ...snap.data() } as Reservation) : null;
    loading.value = false;
  },
  (err) => {
    console.error("Erreur lecture réservation :", err);
    reservation.value = null;
    loading.value = false;
  }
);

// ---------- 2. Le QR Code ----------
const qrImage = ref<string | null>(null);

// On génère l'image quand on connaît le qr_token
watch(
  () => reservation.value?.qr_token,
  async (token) => {
    if (!token) {
      qrImage.value = null;
      return;
    }
    try {
      qrImage.value = await QRCode.toDataURL(token, {
        width: 320,                // taille de l'image en pixels
        margin: 2,                 // bordure blanche (aide la lecture)
        errorCorrectionLevel: "M", // tolère un écran un peu rayé / reflet
      });
    } catch (e) {
      console.error("Erreur génération QR :", e);
      erreur.value = "Impossible de générer le QR Code.";
    }
  },
  { immediate: true }
);

// ---------- 3. Le chronomètre ----------
// "tick" change chaque seconde => le computed se recalcule => l'affichage bouge
const tick = ref(0);
let intervalle: ReturnType<typeof setInterval> | null = null;

watch(
  () => reservation.value?.statut,
  (statut) => {
    if (statut === "en_cours" && !intervalle) {
      intervalle = setInterval(() => tick.value++, 1000);
    } else if (statut !== "en_cours" && intervalle) {
      clearInterval(intervalle);
      intervalle = null;
    }
  },
  { immediate: true }
);

const chrono = computed(() => {
  void tick.value; // dépendance au tick pour forcer le recalcul
  return formatDuration(reservation.value?.heure_entree_reelle);
});

// ---------- Fenêtre d'entrée ----------
const heureFormat = (ms: number) =>
  new Date(ms).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const heureDebutEntree = computed(() => (reservation.value ? heureFormat(debutFenetreEntree(reservation.value)) : ""));
const heureLimite = computed(() => (reservation.value ? heureFormat(finFenetreEntree(reservation.value)) : ""));

// ---------- 4. L'annulation ----------
const annulation = ref(false);

async function confirmerAnnulation() {
  // Fenêtre de confirmation Ionic (pas un confirm() du navigateur)
  const alerte = await alertController.create({
    header: "Annuler la réservation ?",
    message: "La place sera libérée et ce QR Code ne sera plus valable.",
    buttons: [
      { text: "Non", role: "cancel" },
      { text: "Oui, annuler", role: "destructive", handler: () => { annuler(); } },
    ],
  });
  await alerte.present();
}

async function annuler() {
  erreur.value = "";
  annulation.value = true;
  try {
    await annulerReservation(reservationId);
    // Pas besoin de rediriger : onSnapshot affiche le statut 'Annulée' tout seul
  } catch (e) {
    console.error(e);
    const message = e instanceof Error ? e.message : "";
    erreur.value =
      message === "ANNULATION_IMPOSSIBLE"
        ? "Cette réservation ne peut plus être annulée (véhicule déjà entré)."
        : "L'annulation a échoué. Réessaie.";
  } finally {
    annulation.value = false;
  }
}

// ---------- Nettoyage en quittant la page ----------
onUnmounted(() => {
  stopReservation();
  if (intervalle) clearInterval(intervalle);
});
</script>

<style scoped>
.centre {
  text-align: center;
  margin-top: 40px;
}
.centre-texte {
  text-align: center;
  font-size: 14px;
}
.entete {
  text-align: center;
  margin: 8px 0 16px;
}
.libelle {
  margin: 0;
  font-size: 13px;
  color: var(--ion-color-medium);
  text-transform: uppercase;
  letter-spacing: 1px;
}
.numero {
  font-size: 44px;
  font-weight: 800;
  margin: 4px 0 8px;
}
.carte-qr,
.carte-chrono,
.carte-montant {
  text-align: center;
  margin: 0 0 16px;
}
.qr {
  width: 100%;
  max-width: 300px;
  aspect-ratio: 1;
  background: #fff; /* fond blanc même en mode sombre : sinon illisible */
  border-radius: 8px;
}
.aide {
  font-size: 13px;
  color: var(--ion-color-medium);
  margin: 10px 0 0;
}
.ref {
  font-size: 11px;
  color: var(--ion-color-medium);
  margin-top: 4px;
}
.chrono {
  font-size: 48px;
  font-weight: 700;
  font-variant-numeric: tabular-nums; /* les chiffres ne "sautent" pas */
  color: var(--ion-color-success);
  margin: 8px 0;
}
.montant {
  font-size: 40px;
  font-weight: 700;
  margin: 8px 0;
}
.details {
  margin-bottom: 16px;
}
</style>