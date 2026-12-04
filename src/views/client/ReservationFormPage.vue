<template>
  <ion-page>
    <ion-header class="ion-no-border">
      <ion-toolbar class="barre">
        <ion-buttons slot="start">
          <ion-back-button default-href="/client/places" text="" />
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="fond">
      <div class="conteneur">
        <!-- Chargement -->
        <div v-if="chargementPlace" class="etat">
          <ion-spinner name="crescent" />
        </div>

        <!-- Place plus disponible -->
        <div v-else-if="!place || place.statut !== 'libre'" class="etat etat-carte">
          <div class="etat-icone"><ion-icon :icon="carOutline" /></div>
          <p class="etat-titre">Place plus disponible</p>
          <p class="aide">Elle vient d'être réservée ou n'existe plus.</p>
          <ion-button class="btn-secondaire" @click="router.replace('/client/places')">
            Voir les autres places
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
        </div>

        <template v-else>
          <!-- ===== En-tête de page ===== -->
          <header class="entete">
            <span class="pastille-claire">
              <ion-icon :icon="locationOutline" />
              Réservation
            </span>
            <h1 class="titre">Réserver la place {{ place.numero }}</h1>
            <p class="sous-titre">Choisissez vos horaires, vérifiez votre véhicule, et c'est parti.</p>

            <!-- Étapes -->
            <div class="etapes">
              <div v-for="(e, i) in etapes" :key="e.texte" :class="['etape', { ok: e.ok }]">
                <span class="etape-rond">
                  <ion-icon v-if="e.ok" :icon="checkmark" />
                  <span v-else>{{ i + 1 }}</span>
                </span>
                <span class="etape-texte">{{ e.texte }}</span>
              </div>
            </div>
            <div class="progression">
              <div class="progression-barre" :style="{ width: (etapesOk / 3) * 100 + '%' }" />
            </div>
          </header>

          <form class="grille" @submit.prevent="confirmer">
            <!-- 1. La place -->
            <section class="bloc-place">
              <span class="pastille">{{ place.zone }}</span>
              <p class="place-libelle">Votre place</p>
              <p class="place-numero">{{ place.numero }}</p>
              <p class="place-tarif">{{ tarifTexte }}</p>
            </section>

            <!-- 2. Horaires -->
            <section class="bloc bloc-quand">
              <div class="bloc-entete">
                <span class="bloc-icone"><ion-icon :icon="calendarOutline" /></span>
                <div>
                  <h2 class="bloc-titre">Horaires</h2>
                  <p class="bloc-sous-titre">Quand arrivez-vous et repartez-vous ?</p>
                </div>
              </div>

              <div class="deux-champs">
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
              </div>

              <p class="mini-libelle">Durée rapide</p>
              <div class="puces">
                <button
                  v-for="d in dureesRapides"
                  :key="d.heures"
                  type="button"
                  :class="['puce', { active: dureeHeures === d.heures }]"
                  @click="choisirDuree(d.heures)"
                >
                  {{ d.texte }}
                </button>
              </div>
            </section>

            <!-- 3. Véhicule -->
            <section class="bloc bloc-vehicule">
              <div class="bloc-entete">
                <span class="bloc-icone"><ion-icon :icon="carOutline" /></span>
                <div>
                  <h2 class="bloc-titre">Véhicule</h2>
                  <p class="bloc-sous-titre">La plaque sera vérifiée à l'entrée.</p>
                </div>
              </div>

              <ion-input
                v-model="plaque"
                label="Plaque d'immatriculation"
                label-placement="stacked"
                fill="outline"
                placeholder="1234 TBA"
                class="champ"
              />

              <!-- Aperçu façon plaque -->
              <div class="plaque">
                <span class="plaque-bande">MG</span>
                <span class="plaque-texte">{{ plaqueAffichee }}</span>
              </div>
            </section>

            <!-- 4. Pièce d'identité -->
            <section :class="['bloc', 'bloc-kyc', { 'kyc-a-faire': doitEnvoyerPiece }]">
              <div class="bloc-entete">
                <span class="bloc-icone"><ion-icon :icon="idCardOutline" /></span>
                <div class="bloc-entete-texte">
                  <h2 class="bloc-titre">Pièce d'identité</h2>
                  <p class="bloc-sous-titre">CIN ou permis de conduire</p>
                </div>
                <KycStatusBadge :statut="profile?.kyc_statut" />
              </div>

              <p
                v-if="profile?.kyc_statut === 'refuse' && profile?.kyc_motif_refus"
                class="message message-erreur"
              >
                Motif du refus : {{ profile.kyc_motif_refus }}
              </p>
              <p v-if="profile?.kyc_statut === 'en_attente'" class="message message-info">
                Vous pouvez réserver. L'accès au parking sera autorisé après validation.
              </p>
              <p v-if="profile?.kyc_statut === 'valide'" class="message message-ok">
                Identité vérifiée, tout est prêt.
              </p>

              <ion-button
                v-if="doitEnvoyerPiece"
                expand="block"
                class="btn-secondaire"
                :disabled="envoiPiece"
                @click="ajouterPiece"
              >
                <ion-spinner v-if="envoiPiece" name="crescent" />
                <span v-else>{{ profile?.kyc_statut === "refuse" ? "Renvoyer ma pièce" : "Ajouter ma pièce" }}</span>
              </ion-button>
            </section>

            <!-- 5. Résumé + validation -->
            <section class="bloc-resume">
              <h2 class="resume-titre">Récapitulatif</h2>

              <div class="resume-ligne">
                <span><ion-icon :icon="timeOutline" /> Arrivée</span>
                <strong>{{ dateLisible(dateArrivee) }}</strong>
              </div>
              <div class="resume-ligne">
                <span><ion-icon :icon="timeOutline" /> Départ</span>
                <strong>{{ dateLisible(dateDepart) }}</strong>
              </div>
              <div class="resume-ligne">
                <span><ion-icon :icon="carOutline" /> Véhicule</span>
                <strong>{{ plaqueAffichee }}</strong>
              </div>
              <div class="resume-ligne">
                <span><ion-icon :icon="calendarOutline" /> Durée</span>
                <strong>{{ dureeHeures > 0 ? dureeTexte : "—" }}</strong>
              </div>

              <div class="total">
                <div>
                  <p class="resume-libelle">Total estimé</p>
                  <p class="montant">{{ dureeHeures > 0 ? formatTarif(prixEstime) : "—" }}</p>
                </div>
                <span class="total-icone"><ion-icon :icon="walletOutline" /></span>
              </div>

              <p v-if="dureeHeures > 0 && place.tarif_horaire > 0" class="resume-regles">
                {{ resumerRegles(reglesPlace) }}
              </p>
              <p class="resume-regles">Paiement à la sortie, selon la durée réelle.</p>

              <p v-if="dureeHeures <= 0" class="message message-erreur">Le départ doit suivre l'arrivée.</p>
              <p v-if="limiteAtteinte" class="message message-alerte">
                Limite de {{ MAX_RESERVATIONS_ACTIVES }} réservations en cours atteinte.
              </p>
              <p v-if="erreur" class="message message-erreur">{{ erreur }}</p>

              <ion-button
                type="submit"
                expand="block"
                class="btn-principal"
                :disabled="chargement || doitEnvoyerPiece || limiteAtteinte"
              >
                <ion-spinner v-if="chargement" name="crescent" />
                <template v-else>
                  Confirmer la réservation
                  <ion-icon slot="end" :icon="arrowForward" />
                </template>
              </ion-button>
            </section>
          </form>
        </template>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent,
  IonInput, IonButton, IonSpinner,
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
import { IonIcon } from "@ionic/vue";
import {
  calendarOutline,
  carOutline,
  idCardOutline,
  checkmark,
  timeOutline,
  walletOutline,
  arrowForward,
  locationOutline,
} from "ionicons/icons";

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


// ---------- 5. Aides à l'affichage (design) ----------
// Raccourcis de durée : le départ = arrivée + n heures
const dureesRapides = [
  { heures: 1, texte: "1 h" },
  { heures: 2, texte: "2 h" },
  { heures: 4, texte: "4 h" },
  { heures: 8, texte: "8 h" },
  { heures: 24, texte: "1 jour" },
];

function choisirDuree(heures: number) {
  const debut = new Date(dateArrivee.value).getTime();
  if (isNaN(debut)) return;
  dateDepart.value = versDatetimeLocal(new Date(debut + heures * 3600000));
}

// Dates lisibles pour le résumé : "jeu. 4 déc., 14:30"
function dateLisible(valeur: string): string {
  const d = new Date(valeur);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Aperçu de la plaque
const plaqueAffichee = computed(() => plaque.value.trim().toUpperCase() || "1234 TBA");

// Étapes cochées dans l'en-tête
const etapes = computed(() => [
  { texte: "Horaires", ok: dureeHeures.value > 0 },
  { texte: "Véhicule", ok: plaque.value.trim() !== "" },
  { texte: "Identité", ok: !doitEnvoyerPiece.value },
]);
const etapesOk = computed(() => etapes.value.filter((e) => e.ok).length);

</script>

<!-- Le CSS de cette page est dans src/theme/reservation-form.css -->
<style scoped src="@/theme/reservation-form.css"></style>