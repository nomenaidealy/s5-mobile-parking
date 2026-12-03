<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-buttons slot="start">
                    <ion-back-button default-href="/gestionnaire/tabs/vehicules" />
                </ion-buttons>
                <ion-title>Clôture de Session</ion-title>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <div v-if="loading" class="ion-text-center ion-padding">
                <ion-spinner name="crescent" />
            </div>

            <template v-else-if="session">
                <ion-card>
                    <ion-card-header>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <ion-card-title>{{ session.plaque_vehicule }}</ion-card-title>
                            <ion-badge color="primary" style="font-size: 1rem; padding: 6px 10px;">
                                Place {{ session.place_numero }}
                            </ion-badge>
                        </div>
                        <ion-card-subtitle>Client : {{ session.client_nom }}</ion-card-subtitle>
                    </ion-card-header>

                    <ion-card-content>
                        <ion-list lines="none">
                            <ion-item>
                                <ion-icon :icon="timeOutline" slot="start" color="primary" />
                                <ion-label>
                                    <p>Heure d'entrée</p>
                                    <h3><strong>{{ formatDateTime(session.heure_entree_reelle) }}</strong></h3>
                                </ion-label>
                            </ion-item>

                            <ion-item>
                                <ion-icon :icon="cashOutline" slot="start" color="success" />
                                <ion-label>
                                    <p>Tarif horaire ({{ placeZone }})</p>
                                    <h3>{{ tarifHoraire.toLocaleString('fr-FR') }} Ar / heure</h3>
                                </ion-label>
                            </ion-item>
                        </ion-list>

                        <div
                            style="background: #f0fdf4; border: 1px solid #86efac; border-radius: 10px; padding: 16px; text-align: center; margin-top: 12px;">
                            <p style="margin: 0; color: #166534; font-size: 0.9rem;">Montant total à encaisser</p>
                            <h1 style="margin: 6px 0 0; color: #15803d; font-size: 2rem; font-weight: bold;">
                                {{ estimatedAmount.toLocaleString('fr-FR') }} Ar
                            </h1>
                        </div>
                    </ion-card-content>
                </ion-card>

                <div class="ion-padding-horizontal" style="margin-top: 20px;">
                    <ion-button expand="block" size="large" color="success"
                        :disabled="closing || session.statut !== 'en_cours'" @click="confirmCloseSession">
                        <ion-spinner v-if="closing" name="crescent" slot="start" />
                        <ion-icon v-else :icon="exitOutline" slot="start" />
                        Valider la sortie & Libérer la place
                    </ion-button>
                </div>
            </template>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle,
    IonCardSubtitle, IonCardContent, IonBadge, IonList, IonItem, IonIcon, IonLabel, IonButton, IonSpinner, alertController,toastController
} from '@ionic/vue';
import { timeOutline, cashOutline, exitOutline } from 'ionicons/icons';
import { doc, getDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { ParkingPlace, Reservation } from '@/types/parking';
import { formatDateTime, calculateParkingFee } from '@/utils/format';
import { closeParkingSession } from '@/services/serviceGestionnaire';

const route = useRoute();
const router = useRouter();
const sessionId = route.params.id as string;

const session = ref<Reservation | null>(null);
const place = ref<ParkingPlace | null>(null);
const loading = ref(true);
const closing = ref(false);

onMounted(async () => {
    const snap = await getDoc(doc(db, 'reservations', sessionId));
    if (snap.exists()) {
        session.value = { id: snap.id, ...snap.data() } as Reservation;
        const placeSnap = await getDoc(doc(db, 'places', session.value.id_place));
        if (placeSnap.exists()) {
            place.value = { id: placeSnap.id, ...placeSnap.data() } as ParkingPlace;
        }
    }
    loading.value = false;
});

const tarifHoraire = computed(() => session.value?.tarif_horaire ?? place.value?.tarif_horaire ?? 0);
const placeZone = computed(() => place.value?.zone ?? 'Standard');

const estimatedAmount = computed(() => {
    if (!session.value?.heure_entree_reelle) return 0;
    return calculateParkingFee(session.value.heure_entree_reelle as Timestamp, tarifHoraire.value);
});

async function confirmCloseSession() {
    if (!session.value) return;

    const alert = await alertController.create({
        header: 'Confirmer la sortie',
        message: `Encaisser ${estimatedAmount.value.toLocaleString('fr-FR')} Ar et libérer la place ${session.value.place_numero} ?`,
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            {
                text: 'Confirmer',
                handler: async () => {
                    closing.value = true;
                    try {
                        const finalAmount = await closeParkingSession(session.value!);
                        const toast = await toastController.create({
                            message: `Sortie validée (${finalAmount.toLocaleString('fr-FR')} Ar). Place ${session.value!.place_numero} libérée.`,
                            duration: 3000,
                            color: 'success'
                        });
                        await toast.present();
                        router.replace('/gestionnaire/tabs/vehicules');
                    } catch (err: any) {
                        const toast = await toastController.create({
                            message: err.message || 'Erreur lors de la clôture.',
                            duration: 3000,
                            color: 'danger'
                        });
                        await toast.present();
                    } finally {
                        closing.value = false;
                    }
                }
            }
        ]
    });

    await alert.present();
}
</script>