<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button default-href="/client/reservations" />
        </ion-buttons>
        <ion-title>Réservation</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div v-if="loading" class="vide">
        <ion-spinner />
      </div>
      <div v-else-if="!reservation" class="vide">
        <p>Réservation introuvable.</p>
        <ion-button fill="outline" router-link="/client/reservations">Retour</ion-button>
      </div>

      <template v-else>
        <div class="entete">
          <p class="titre-section">Place</p>
          <p class="numero">{{ reservation.place_numero }}</p>
          <ReservationStatusBadge :statut="reservation.statut" />
        </div>

        <div v-if="reservation.statut === 'reservee'" class="carte centre">
          <img v-if="qrImage" :src="qrImage" alt="QR Code d'accès" class="qr" />
          <ion-spinner v-else />
          <p class="aide">Entrée entre {{ heureDebutEntree }} et {{ heureLimite }}</p>
          <ion-text v-if="profile?.kyc_statut !== 'valide'" color="warning">
            <p class="aide-forte">Pièce d'identité non validée : entrée refusée.</p>
          </ion-text>
        </div>

        <div v-if="reservation.statut === 'en_cours'" class="carte centre">
          <p class="titre-section">En cours</p>
          <p class="chrono">{{ chrono }}</p>
          <p class="aide">Entrée {{ formatDateTime(reservation.heure_entree_reelle) }}</p>
        </div>

        <div v-if="reservation.statut === 'terminee'" class="carte centre">
          <p class="titre-section">Total</p>
          <p class="montant">{{ formatTarif(reservation.montant_total) }}</p>
          <p class="aide" v-if="reservation.heures_facturees !== undefined">
            {{ reservation.heures_facturees }} h
            <span v-if="reservation.tarif_horaire"> × {{ formatTarif(reservation.tarif_horaire) }}</span>
            <span v-if="reservation.majoration"> + {{ formatTarif(reservation.majoration) }} dépassement</span>
          </p>
          <p class="aide" v-if="reservation.mode_paiement">{{ LIBELLES_PAIEMENT[reservation.mode_paiement] }}</p>
        </div>

        <div v-if="reservation.statut === 'expiree'" class="carte">
          <ion-text color="warning"><p>Expirée : pas d'arrivée avant {{ heureLimite }}.</p></ion-text>
        </div>

        <ion-list lines="full" class="carte">
          <ion-item>
            <ion-label>Arrivée</ion-label>
            <ion-note slot="end">{{ formatDateTime(reservation.date_debut_prevue) }}</ion-note>
          </ion-item>
          <ion-item>
            <ion-label>Durée</ion-label>
            <ion-note slot="end">{{ formatDureePrevue(reservation.duree_prevue_heures) }}</ion-note>
          </ion-item>
          <ion-item>
            <ion-label>Véhicule</ion-label>
            <ion-note slot="end">{{ reservation.plaque_vehicule }}</ion-note>
          </ion-item>
          <ion-item v-if="reservation.heure_sortie_reelle">
            <ion-label>Sortie</ion-label>
            <ion-note slot="end">{{ formatDateTime(reservation.heure_sortie_reelle) }}</ion-note>
          </ion-item>
          <ion-item v-if="reservation.regles_tarif">
            <ion-label class="ion-text-wrap">
              <p>Tarif garanti</p>
              <p>{{ formatTarif(reservation.regles_tarif.tarif_horaire) }} / h · {{ resumerRegles(reservation.regles_tarif) }}</p>
            </ion-label>
          </ion-item>
        </ion-list>

        <ion-text color="danger" v-if="erreur"><p>{{ erreur }}</p></ion-text>

        <ion-button
          v-if="reservation.statut === 'reservee'"
          expand="block"
          color="danger"
          fill="outline"
          :disabled="annulation"
          @click="confirmerAnnulation"
        >
          <ion-spinner v-if="annulation" name="crescent" />
          <span v-else>Annuler</span>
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
  IonList, IonItem, IonLabel, IonNote,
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
import { LIBELLES_PAIEMENT, resumerRegles } from "@/utils/tarification";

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
    message: "Le QR Code ne sera plus valable.",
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
        ? "Annulation impossible : véhicule déjà entré."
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
.entete {
  text-align: center;
  margin-bottom: 12px;
}
.entete .titre-section {
  margin: 0;
}
.numero {
  margin: 0 0 6px;
  font-size: 2.6rem;
  font-weight: 800;
}
.qr {
  width: 100%;
  max-width: 260px;
  aspect-ratio: 1;
  background: white;
  border-radius: 8px;
}
.aide-forte {
  margin: 8px 0 0;
  font-size: 0.85rem;
  font-weight: 600;
}
.chrono {
  margin: 4px 0;
  font-size: 2.6rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--ion-color-primary);
}
.titre-section {
  margin-top: 0;
}
</style>