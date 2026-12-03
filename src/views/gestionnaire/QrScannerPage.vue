<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Contrôle Entrée (Scan QR)</ion-title>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <!-- Bloc Caméra Native -->
            <ion-card>
                <ion-card-header>
                    <ion-card-title style="font-size: 1.1rem;">Scanner le pass client</ion-card-title>
                    <ion-card-subtitle>Vérification automatique de la réservation et du statut KYC</ion-card-subtitle>
                </ion-card-header>
                <ion-card-content class="ion-text-center">
                    <div
                        style="background: #f1f5f9; border: 2px dashed #94a3b8; border-radius: 12px; padding: 28px 16px; margin-bottom: 16px;">
                        <ion-icon :icon="qrCodeOutline" style="font-size: 64px; color: var(--ion-color-primary);" />
                        <p style="margin-top: 8px; color: #475569;">
                            Placez le QR Code du client devant la caméra
                        </p>
                    </div>

                    <ion-button expand="block" size="large" :disabled="processing" @click="startNativeScan">
                        <ion-icon :icon="cameraOutline" slot="start" />
                        Ouvrir la caméra QR
                    </ion-button>
                </ion-card-content>
            </ion-card>

            <!-- Bloc Saisie Manuelle / Test Web -->
            <ion-card>
                <ion-card-header>
                    <ion-card-title style="font-size: 1rem;">Saisie manuelle du code (Secours / Web)</ion-card-title>
                </ion-card-header>
                <ion-card-content>
                    <ion-item fill="outline" style="margin-bottom: 12px;">
                        <ion-input v-model="manualToken" label="Token QR" label-placement="floating"
                            placeholder="Ex: SP-2026-XYZ123" @keyup.enter="processToken(manualToken)" />
                    </ion-item>

                    <ion-button expand="block" fill="outline" :disabled="processing || !manualToken.trim()"
                        @click="processToken(manualToken)">
                        <ion-spinner v-if="processing" name="crescent" slot="start" />
                        <ion-icon v-else :icon="checkmarkDoneOutline" slot="start" />
                        Valider ce code
                    </ion-button>
                </ion-card-content>
            </ion-card>

            <!-- Résultat : Succès -->
            <ion-card v-if="validatedReservation" style="border-left: 6px solid #16a34a; background: #f0fdf4;">
                <ion-card-header>
                    <div style="display: flex; align-items: center; gap: 8px; color: #15803d;">
                        <ion-icon :icon="checkmarkCircleOutline" style="font-size: 28px;" />
                        <ion-card-title style="color: #15803d;">Entrée Autorisée</ion-card-title>
                    </div>
                </ion-card-header>
                <ion-card-content style="color: #14532d;">
                    <p><strong>Client :</strong> {{ validatedReservation.client_nom }}</p>
                    <p><strong>Véhicule :</strong> {{ validatedReservation.plaque_vehicule }}</p>
                    <p><strong>Place attribuée :</strong> {{ validatedReservation.place_numero }}</p>
                    <p style="margin-top: 8px; font-size: 0.85rem;">
                        La place est désormais marquée <strong>Occupée</strong> et le chronomètre de stationnement a
                        démarré.
                    </p>
                </ion-card-content>
            </ion-card>

            <!-- Résultat : Erreur / Refus -->
            <ion-card v-if="errorMessage" style="border-left: 6px solid #dc2626; background: #fef2f2;">
                <ion-card-header>
                    <div style="display: flex; align-items: center; gap: 8px; color: #b91c1c;">
                        <ion-icon :icon="alertCircleOutline" style="font-size: 28px;" />
                        <ion-card-title style="color: #b91c1c;">Entrée Refusée</ion-card-title>
                    </div>
                </ion-card-header>
                <ion-card-content style="color: #7f1d1d;">
                    <p>{{ errorMessage }}</p>
                </ion-card-content>
            </ion-card>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import {
  IonPage,IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle,
  IonCardContent, IonItem, IonInput, IonButton, IonIcon, IonSpinner, alertController, toastController
} from '@ionic/vue';
import { qrCodeOutline, cameraOutline, checkmarkDoneOutline, checkmarkCircleOutline, alertCircleOutline } from 'ionicons/icons';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { trouverReservationParQr, validerEntree } from '@/services/serviceGestionnaire';
import type { Reservation } from '@/types/parking';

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
    // 1. Retrouver la réservation (aucune écriture)
    const reservation = await trouverReservationParQr(token);

    // 2. Le gestionnaire compare la plaque attendue avec le véhicule devant lui
    const plaqueConfirmee = await confirmerPlaque(reservation);
    if (!plaqueConfirmee) {
      errorMessage.value = `Entrée refusée : la plaque ne correspond pas à la réservation (${reservation.plaque_vehicule}).`;
      return;
    }

    // 3. Valider l'entrée (transaction, contrôles refaits)
    const res = await validerEntree(reservation.id!);
    validatedReservation.value = res;
    manualToken.value = '';

    const toast = await toastController.create({
      message: `Entrée validée : ${res.plaque_vehicule} (Place ${res.place_numero})`,
      duration: 3500,
      color: 'success'
    });
    await toast.present();
  } catch (err: any) {
    errorMessage.value = err.message || 'Erreur lors de la validation du QR Code.';
  } finally {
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