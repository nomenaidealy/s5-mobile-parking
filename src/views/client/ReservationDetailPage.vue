<template>
  <ion-page>
    <ion-header class="ion-no-border">
      <ion-toolbar class="barre">
        <ion-buttons slot="start">
          <ion-back-button default-href="/client/reservations" text="" />
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="fond">
      <div class="conteneur">
        <!-- Chargement -->
        <div v-if="loading" class="etat">
          <ion-spinner name="crescent" />
        </div>

        <!-- Introuvable -->
        <div v-else-if="!reservation" class="etat etat-carte">
          <div class="etat-icone"><ion-icon :icon="qrCodeOutline" /></div>
          <p class="etat-titre">Réservation introuvable</p>
          <ion-button class="btn-secondaire" router-link="/client/reservations">
            Mes réservations
          </ion-button>
        </div>

        <div v-else class="grille">
          <!-- ===================== TITRE (hors de la carte) ===================== -->
          <header class="entete">
            <div class="entete-ligne">
              <span class="pastille">
                <ion-icon :icon="qrCodeOutline" />
                Ma réservation
              </span>
              <ReservationStatusBadge :statut="reservation.statut" />
            </div>

            <h1 :class="['titre', { 'titre-barre': reservation.statut === 'annulee' || reservation.statut === 'expiree' }]">
              Place <span class="titre-numero">{{ reservation.place_numero }}</span>
            </h1>

            <div class="entete-infos">
              <span class="info">
                <ion-icon :icon="calendarOutline" />
                {{ formatDateTime(reservation.date_debut_prevue) }}
              </span>
              <span class="plaque">{{ reservation.plaque_vehicule }}</span>
            </div>
          </header>

          <!-- ===================== CARTE QR / CHRONO / REÇU ===================== -->
          <section :class="['billet', `billet-${reservation.statut}`]">
            <div class="billet-bas">
              <!-- RÉSERVÉE : QR Code -->
              <template v-if="reservation.statut === 'reservee'">
                <div class="qr-cadre">
                  <img v-if="qrImage" :src="qrImage" alt="QR Code d'accès" class="qr" />
                  <ion-spinner v-else name="crescent" />
                </div>
                <p class="bas-titre">Présentez ce QR Code à l'entrée</p>

                <div class="fenetre">
                  <ion-icon :icon="enterOutline" />
                  <span>Entrée entre <strong>{{ heureDebutEntree }}</strong> et <strong>{{ heureLimite }}</strong></span>
                </div>

                <p v-if="profile?.kyc_statut !== 'valide'" class="message message-alerte">
                  <ion-icon :icon="warningOutline" />
                  Pièce d'identité non validée : l'entrée sera refusée.
                </p>
              </template>

              <!-- EN COURS : chronomètre -->
              <template v-else-if="reservation.statut === 'en_cours'">
                <p class="bas-libelle">Stationnement en cours</p>
                <p :class="['chrono', { 'chrono-depasse': depassement }]">{{ chrono }}</p>

                <div class="avancement">
                  <div
                    :class="['avancement-barre', { depasse: depassement }]"
                    :style="{ width: progression + '%' }"
                  />
                </div>
                <div class="avancement-legende">
                  <span>Entrée {{ formatDateTime(reservation.heure_entree_reelle) }}</span>
                  <span v-if="heureFinPrevue">Fin prévue {{ heureFinPrevue }}</span>
                </div>

                <p v-if="depassement" class="message message-alerte">
                  <ion-icon :icon="warningOutline" />
                  Durée prévue dépassée : un supplément peut s'appliquer.
                </p>
              </template>

              <!-- TERMINÉE : reçu -->
              <template v-else-if="reservation.statut === 'terminee'">
                <div class="recu-icone"><ion-icon :icon="receiptOutline" /></div>
                <p class="bas-libelle">Total payé</p>
                <p class="montant">{{ formatTarif(reservation.montant_total) }}</p>

                <div class="recu">
                  <div v-if="reservation.heures_facturees !== undefined" class="recu-ligne">
                    <span>
                      {{ reservation.heures_facturees }} h
                      <template v-if="reservation.tarif_horaire"> × {{ formatTarif(reservation.tarif_horaire) }}</template>
                    </span>
                    <span v-if="reservation.tarif_horaire">
                      {{ formatTarif(reservation.heures_facturees * reservation.tarif_horaire) }}
                    </span>
                  </div>
                  <div v-if="reservation.majoration" class="recu-ligne">
                    <span>Dépassement</span>
                    <span>+ {{ formatTarif(reservation.majoration) }}</span>
                  </div>
                  <div v-if="reservation.mode_paiement" class="recu-ligne">
                    <span>Paiement</span>
                    <span>{{ LIBELLES_PAIEMENT[reservation.mode_paiement] }}</span>
                  </div>
                </div>
              </template>

              <!-- EXPIRÉE -->
              <template v-else-if="reservation.statut === 'expiree'">
                <div class="etat-icone icone-orange"><ion-icon :icon="timeOutline" /></div>
                <p class="bas-titre">Réservation expirée</p>
                <p class="bas-texte">Aucune arrivée avant {{ heureLimite }}. La place a été libérée.</p>
              </template>

              <!-- ANNULÉE -->
              <template v-else-if="reservation.statut === 'annulee'">
                <div class="etat-icone icone-rouge"><ion-icon :icon="closeCircleOutline" /></div>
                <p class="bas-titre">Réservation annulée</p>
                <p class="bas-texte">Ce QR Code n'est plus valable.</p>
              </template>
            </div>
          </section>

          <!-- ===================== DÉTAILS ===================== -->
          <section class="colonne">
            <div class="details">
              <h2 class="details-titre">Détails</h2>

              <div class="detail">
                <span class="detail-icone"><ion-icon :icon="calendarOutline" /></span>
                <span class="detail-libelle">Arrivée prévue</span>
                <span class="detail-valeur">{{ formatDateTime(reservation.date_debut_prevue) }}</span>
              </div>
              <div class="detail">
                <span class="detail-icone"><ion-icon :icon="hourglassOutline" /></span>
                <span class="detail-libelle">Durée prévue</span>
                <span class="detail-valeur">{{ formatDureePrevue(reservation.duree_prevue_heures) }}</span>
              </div>
              <div class="detail">
                <span class="detail-icone"><ion-icon :icon="carOutline" /></span>
                <span class="detail-libelle">Véhicule</span>
                <span class="detail-valeur">{{ reservation.plaque_vehicule }}</span>
              </div>
              <div v-if="reservation.heure_sortie_reelle" class="detail">
                <span class="detail-icone"><ion-icon :icon="exitOutline" /></span>
                <span class="detail-libelle">Sortie</span>
                <span class="detail-valeur">{{ formatDateTime(reservation.heure_sortie_reelle) }}</span>
              </div>
              <div v-if="reservation.regles_tarif" class="detail detail-tarif">
                <span class="detail-icone icone-lime"><ion-icon :icon="pricetagOutline" /></span>
                <div class="detail-bloc">
                  <span class="detail-libelle">Tarif garanti</span>
                  <span class="detail-valeur">
                    {{ formatTarif(reservation.regles_tarif.tarif_horaire) }} / h
                  </span>
                  <span class="detail-regles">{{ resumerRegles(reservation.regles_tarif) }}</span>
                </div>
              </div>
            </div>

            <p v-if="erreur" class="message message-erreur">{{ erreur }}</p>

            <ion-button
              v-if="reservation.statut === 'reservee'"
              expand="block"
              class="btn-annuler"
              :disabled="annulation"
              @click="confirmerAnnulation"
            >
              <ion-spinner v-if="annulation" name="crescent" />
              <span v-else>Annuler la réservation</span>
            </ion-button>
          </section>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import {
  IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent,
  IonButton, IonSpinner, IonIcon, alertController,
} from "@ionic/vue";
import {
  calendarOutline,
  hourglassOutline,
  carOutline,
  exitOutline,
  pricetagOutline,
  timeOutline,
  warningOutline,
  closeCircleOutline,
  receiptOutline,
  enterOutline,
  qrCodeOutline,
} from "ionicons/icons";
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

// ---------- 5. Aides à l'affichage (design) ----------
// Fin prévue de la session en cours = entrée réelle + durée prévue
const finPrevueMs = computed(() => {
  const r = reservation.value;
  if (!r?.heure_entree_reelle || !r.duree_prevue_heures) return null;
  return r.heure_entree_reelle.toMillis() + r.duree_prevue_heures * 3600000;
});

const heureFinPrevue = computed(() => (finPrevueMs.value ? heureFormat(finPrevueMs.value) : ""));

// Avancement de la session (0 à 100 %), se met à jour avec le chrono
const progression = computed(() => {
  void tick.value;
  const r = reservation.value;
  if (!r?.heure_entree_reelle || !finPrevueMs.value) return 0;
  const debut = r.heure_entree_reelle.toMillis();
  const pct = ((Date.now() - debut) / (finPrevueMs.value - debut)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
});

const depassement = computed(() => {
  void tick.value;
  return finPrevueMs.value !== null && Date.now() > finPrevueMs.value;
});

// ---------- Nettoyage en quittant la page ----------
onUnmounted(() => {
  stopReservation();
  if (intervalle) clearInterval(intervalle);
});
</script>

<!-- Le CSS de cette page est dans src/theme/client/reservation-detail.css -->
<style scoped src="@/theme/client/reservation-detail.css"></style>
