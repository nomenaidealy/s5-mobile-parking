<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Scanner</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="seDeconnecter" aria-label="Se déconnecter">
                        <ion-icon slot="icon-only" :icon="logOutOutline" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <div class="carte centre">
                <ion-icon :icon="qrCodeOutline" class="icone-qr" />
                <p class="aide">QR client ou ticket : entrée ou sortie.</p>
                <ion-button expand="block" :disabled="processing" @click="startNativeScan">
                    <ion-icon :icon="cameraOutline" slot="start" />
                    Scanner
                </ion-button>
            </div>

            <div class="carte">
                <ion-input v-model="manualToken" label="Code" label-placement="stacked" fill="outline"
                    placeholder="T-4KX9QZ" class="champ" @keyup.enter="processToken(manualToken)" />
                <ion-button expand="block" fill="outline" :disabled="processing || !manualToken.trim()"
                    @click="processToken(manualToken)">
                    <ion-spinner v-if="processing" name="crescent" slot="start" />
                    <ion-icon v-else :icon="checkmarkDoneOutline" slot="start" />
                    Valider le code
                </ion-button>
            </div>

            <div v-if="validatedReservation" class="carte resultat-succes">
                <ion-text color="success">
                    <p class="resultat-titre"><ion-icon :icon="checkmarkCircleOutline" /> Entrée validée</p>
                </ion-text>
                <p>{{ validatedReservation.plaque_vehicule }} · Place {{ validatedReservation.place_numero }}</p>
                <p class="aide">{{ validatedReservation.client_nom }}</p>
            </div>

            <ion-modal :is-open="verification !== null" :backdrop-dismiss="false">
                <ion-header>
                    <ion-toolbar color="primary">
                        <ion-title>Vérifier la pièce</ion-title>
                    </ion-toolbar>
                </ion-header>
                <ion-content v-if="verification" class="ion-padding">
                    <p class="titre-section">{{ verification.nom }}</p>
                    <img :src="verification.image" alt="Pièce d'identité envoyée" class="piece" />
                    <p class="aide">Comparez avec la pièce présentée par le conducteur.</p>
                    <ion-button expand="block" color="success" :disabled="processing" @click="validerPieceAuGuichet">
                        <ion-icon :icon="checkmarkCircleOutline" slot="start" />
                        Pièce conforme
                    </ion-button>
                    <ion-button expand="block" color="danger" fill="outline" :disabled="processing" @click="refuserPieceAuGuichet">
                        Refuser
                    </ion-button>
                </ion-content>
            </ion-modal>

            <div v-if="errorMessage" class="carte resultat-erreur">
                <ion-text color="danger">
                    <p class="resultat-titre"><ion-icon :icon="alertCircleOutline" /> Refusé</p>
                </ion-text>
                <p>{{ errorMessage }}</p>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonContent, IonInput, IonButton, IonIcon, IonSpinner, IonText,
  IonModal, alertController, toastController
} from '@ionic/vue';
import { qrCodeOutline, cameraOutline, checkmarkDoneOutline, checkmarkCircleOutline, alertCircleOutline, logOutOutline } from 'ionicons/icons';
import { deconnecterUtilisateur } from '@/services/authService';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { useRouter } from 'vue-router';
import {
  approveClientKyc, lireClientAvecPiece, rejectClientKyc, trouverReservationParQr, validerEntree, verifierReservationPourEntree
} from '@/services/serviceGestionnaire';
import type { Reservation } from '@/types/parking';

const router = useRouter();

async function seDeconnecter() {
  await deconnecterUtilisateur();
  router.replace('/login');
}
const manualToken = ref('');
const processing = ref(false);
const validatedReservation = ref<Reservation | null>(null);
const errorMessage = ref<string | null>(null);

async function processToken(token: string) {
  if (!token.trim()) return;

  processing.value = true;
  validatedReservation.value = null;
  errorMessage.value = null;

  try {
    // 1. Retrouver la réservation ou le ticket (aucune écriture)
    const reservation = await trouverReservationParQr(token);

    // Véhicule déjà garé : c'est une sortie
    if (reservation.statut === 'en_cours') {
      manualToken.value = '';
      const toast = await toastController.create({
        message: `Sortie : ${reservation.plaque_vehicule} (Place ${reservation.place_numero})`,
        duration: 2500,
        color: 'primary'
      });
      await toast.present();
      router.push(`/gestionnaire/session/${reservation.id}?ticket=ok`);
      return;
    }

    verifierReservationPourEntree(reservation);

    // 2. Le gestionnaire compare la plaque attendue avec le véhicule devant lui
    const plaqueConfirmee = await confirmerPlaque(reservation);
    if (!plaqueConfirmee) {
      errorMessage.value = `Entrée refusée : la plaque ne correspond pas à la réservation (${reservation.plaque_vehicule}).`;
      return;
    }

    // 3. Identité : pièce validée, à vérifier au guichet, ou absente
    if (!reservation.id_client) {
      errorMessage.value = 'Réservation sans client.';
      return;
    }
    const { client, image } = await lireClientAvecPiece(reservation.id_client);

    if (client.kyc_statut === 'en_attente' && image) {
      verification.value = { reservation: reservation, uid: reservation.id_client, nom: client.nom_complet, image: image };
      return;
    }
    if (client.kyc_statut !== 'valide') {
      errorMessage.value = client.kyc_statut === 'refuse'
        ? 'Pièce refusée : proposez une entrée sans réservation.'
        : 'Aucune pièce envoyée : proposez une entrée sans réservation.';
      return;
    }

    await terminerEntree(reservation.id!);
  } catch (err: any) {
    errorMessage.value = err.message || 'Erreur lors de la validation du QR Code.';
  } finally {
    processing.value = false;
  }
}

async function terminerEntree(reservationId: string) {
  const res = await validerEntree(reservationId);
  validatedReservation.value = res;
  manualToken.value = '';

  const toast = await toastController.create({
    message: `Entrée validée : ${res.plaque_vehicule} (Place ${res.place_numero})`,
    duration: 3500,
    color: 'success'
  });
  await toast.present();
}

// Pièce « en attente » : le gestionnaire la compare à la pièce physique
interface VerificationPiece {
  reservation: Reservation;
  uid: string;
  nom: string;
  image: string;
}

const verification = ref<VerificationPiece | null>(null);

async function validerPieceAuGuichet() {
  if (!verification.value) return;
  const enCours = verification.value;
  processing.value = true;
  try {
    await approveClientKyc(enCours.uid);
    verification.value = null;
    await terminerEntree(enCours.reservation.id!);
  } catch (err: any) {
    verification.value = null;
    errorMessage.value = err.message || "Erreur lors de la validation de l'entrée.";
  } finally {
    processing.value = false;
  }
}

async function refuserPieceAuGuichet() {
  if (!verification.value) return;
  const enCours = verification.value;
  processing.value = true;
  try {
    await rejectClientKyc(enCours.uid, 'Pièce non conforme au guichet');
    errorMessage.value = 'Pièce refusée : entrée refusée.';
  } catch (err: any) {
    errorMessage.value = err.message || 'Erreur lors du refus.';
  } finally {
    verification.value = null;
    processing.value = false;
  }
}

/** Affiche la plaque attendue ; renvoie true si le gestionnaire confirme qu'elle correspond. */
async function confirmerPlaque(reservation: Reservation): Promise<boolean> {
  const alert = await alertController.create({
    header: 'Vérifier le véhicule',
    subHeader: reservation.plaque_vehicule,
    message: `Client : ${reservation.client_nom} — Place ${reservation.place_numero}. La plaque du véhicule correspond-elle ?`,
    backdropDismiss: false,
    buttons: [
      { text: 'Non, refuser', role: 'cancel' },
      { text: 'Oui, valider l’entrée', role: 'confirm' }
    ]
  });
  await alert.present();
  const { role } = await alert.onDidDismiss();
  return role === 'confirm';
}

async function promptModuleInstallation() {
  const alert = await alertController.create({
    header: 'Module de scan requis',
    message:
      'Le composant Google Barcode Scanner n’est pas encore installé sur ce téléphone (~2 Mo). Voulez-vous lancer son installation maintenant ?',
    buttons: [
      {
        text: 'Plus tard',
        role: 'cancel'
      },
      {
        text: 'Installer maintenant',
        handler: async () => {
          try {
            const toast = await toastController.create({
              message:
                'Téléchargement du module Google en cours... Veuillez patienter environ 20 à 30 secondes avant de relancer le scan.',
              duration: 8000,
              color: 'warning'
            });
            await toast.present();

            await BarcodeScanner.installGoogleBarcodeScannerModule();

            errorMessage.value =
              'Installation lancée en arrière-plan par Google Play Services. Patientez 20 à 30 secondes avec Internet actif puis appuyez à nouveau sur « Ouvrir la caméra QR ».';
          } catch (installErr: any) {
            errorMessage.value =
              installErr.message || 'Échec du lancement de l’installation du module Google.';
          }
        }
      }
    ]
  });

  await alert.present();
}

async function startNativeScan() {
  if (!Capacitor.isNativePlatform()) {
    errorMessage.value =
      'La caméra native nécessite Android. Utilisez la saisie manuelle ci-dessous sur navigateur.';
    return;
  }

  errorMessage.value = null;

  try {
    // 1. Vérifier si le module Google Barcode Scanner est présent
    const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
    if (!available) {
      await promptModuleInstallation();
      return;
    }

    // 2. Demander la permission caméra et lancer le scan
    const { camera } = await BarcodeScanner.requestPermissions();
    if (camera !== 'granted' && camera !== 'limited') {
      errorMessage.value =
        'Permission caméra refusée. Autorisez la caméra dans les paramètres Android.';
      return;
    }

    const { barcodes } = await BarcodeScanner.scan();
    if (barcodes.length > 0 && barcodes[0].rawValue) {
      await processToken(barcodes[0].rawValue);
    }
  } catch (err: any) {
    errorMessage.value = err.message || 'Impossible de lancer le scanner caméra.';
  }
}
</script>

<style scoped>
.piece {
    width: 100%;
    max-height: 50vh;
    object-fit: contain;
    border-radius: 8px;
    margin-bottom: 8px;
}
.icone-qr {
    font-size: 56px;
    color: var(--ion-color-primary);
}
</style>
