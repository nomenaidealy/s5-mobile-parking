<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Gestion des Places</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="openCreateModal">
                        <ion-icon :icon="addOutline" slot="start" />
                        Ajouter
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>

            <ion-toolbar>
                <ion-segment v-model="selectedZone" scrollable>
                    <ion-segment-button value="toutes">
                        <ion-label>Toutes ({{ places.length }})</ion-label>
                    </ion-segment-button>
                    <ion-segment-button v-for="zone in ZONES" :key="zone" :value="zone">
                        <ion-label>{{ zone }}</ion-label>
                    </ion-segment-button>
                </ion-segment>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <div v-if="loading" class="ion-text-center ion-padding">
                <ion-spinner name="crescent" />
            </div>

            <ion-list v-else-if="filteredPlaces.length > 0" lines="full">
                <ion-item v-for="place in filteredPlaces" :key="place.id">
                    <ion-badge slot="start" :color="getStatusColor(place.statut)"
                        style="padding: 8px 10px; min-width: 68px; text-align: center;">
                        {{ place.numero }}
                    </ion-badge>

                    <ion-label>
                        <h2><strong>Zone : {{ place.zone }}</strong></h2>
                        <p>{{ place.tarif_horaire.toLocaleString('fr-FR') }} Ar / heure</p>
                        <p style="text-transform: capitalize;">Statut : {{ place.statut }}</p>
                    </ion-label>

                    <ion-buttons slot="end">
                        <ion-button fill="clear" color="primary" @click="openEditAlert(place)">
                            <ion-icon :icon="createOutline" slot="icon-only" />
                        </ion-button>
                        <ion-button fill="clear" color="danger" :disabled="place.statut !== 'libre'"
                            @click="confirmDelete(place)">
                            <ion-icon :icon="trashOutline" slot="icon-only" />
                        </ion-button>
                    </ion-buttons>
                </ion-item>
            </ion-list>

            <div v-else class="ion-text-center ion-padding" style="margin-top: 40px; color: var(--ion-color-medium);">
                <ion-icon :icon="gridOutline" style="font-size: 48px;" />
                <p>Aucune place configurée dans cette zone.</p>
                <ion-button fill="outline" @click="openCreateModal" style="margin-top: 8px;">
                    <ion-icon :icon="addOutline" slot="start" />
                    Créer une place
                </ion-button>
            </div>

            <!-- Modale d'ajout d'une place -->
            <ion-modal :is-open="isModalOpen" @didDismiss="isModalOpen = false">
                <ion-header>
                    <ion-toolbar color="primary">
                        <ion-title>Nouvelle place</ion-title>
                        <ion-buttons slot="end">
                            <ion-button @click="isModalOpen = false">Fermer</ion-button>
                        </ion-buttons>
                    </ion-toolbar>
                </ion-header>

                <ion-content class="ion-padding">
                    <ion-item fill="outline" class="ion-margin-bottom">
                        <ion-input v-model="newPlace.numero" label="Numéro de place *" label-placement="floating"
                            placeholder="Ex: S-01, VIP-01" />
                    </ion-item>

                    <ion-item fill="outline" class="ion-margin-bottom">
                        <ion-select v-model="newPlace.zone" label="Zone *" label-placement="floating">
                            <ion-select-option v-for="zone in ZONES" :key="zone" :value="zone">
                                {{ zone }}
                            </ion-select-option>
                        </ion-select>
                    </ion-item>

                    <ion-item fill="outline" class="ion-margin-bottom">
                        <ion-input v-model.number="newPlace.tarif_horaire" type="number" label="Tarif horaire (Ar) *"
                            label-placement="floating" placeholder="Ex: 2000" />
                    </ion-item>

                    <ion-button expand="block" :disabled="saving" @click="handleCreatePlace">
                        <ion-spinner v-if="saving" name="crescent" slot="start" />
                        Enregistrer la place
                    </ion-button>
                </ion-content>
            </ion-modal>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';
import {
    IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonSegment, IonSegmentButton, toastController,
    IonLabel, IonContent, IonList, IonItem, IonBadge, IonSpinner, IonModal, IonInput, IonSelect, IonSelectOption, alertController,
} from '@ionic/vue';
import { addOutline, createOutline, trashOutline, gridOutline } from 'ionicons/icons';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { ParkingPlace, PlaceStatut, PlaceZone } from '@/types/parking';
import { addParkingPlace, updateParkingPlace, deleteParkingPlace, ParkingPlaceFormData } from '@/services/serviceGestionnaire';

const ZONES: PlaceZone[] = ['Sous-sol', 'Extérieur', 'VIP', 'Électrique'];

const places = ref<ParkingPlace[]>([]);
const loading = ref(true);
const saving = ref(false);
const isModalOpen = ref(false);
const selectedZone = ref<'toutes' | PlaceZone>('toutes');

const newPlace = ref<ParkingPlaceFormData>({
    numero: '',
    zone: 'Sous-sol',
    tarif_horaire: 2000
});

const unsubscribe = onSnapshot(
    collection(db, 'places'),
    (snap) => {
        places.value = snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as ParkingPlace))
            .sort((a, b) => a.numero.localeCompare(b.numero, 'fr', { numeric: true }));
        loading.value = false;
    },
    (err) => {
        console.error('Erreur chargement places :', err);
        loading.value = false;
    }
);

onUnmounted(() => unsubscribe());

const filteredPlaces = computed(() => {
    if (selectedZone.value === 'toutes') return places.value;
    return places.value.filter((p) => p.zone === selectedZone.value);
});

function getStatusColor(statut: PlaceStatut) {
    switch (statut) {
        case 'libre':
            return 'success';
        case 'reservee':
            return 'warning';
        case 'occupee':
            return 'danger';
        default:
            return 'medium';
    }
}

async function showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await toastController.create({ message, duration: 2500, color });
    await toast.present();
}

function openCreateModal() {
    newPlace.value = { numero: '', zone: 'Sous-sol', tarif_horaire: 2000 };
    isModalOpen.value = true;
}

async function handleCreatePlace() {
    saving.value = true;
    try {
        await addParkingPlace(newPlace.value);
        isModalOpen.value = false;
        await showToast(`Place ${newPlace.value.numero.toUpperCase()} ajoutée.`, 'success');
    } catch (err: any) {
        await showToast(err.message || 'Erreur lors de la création.', 'danger');
    } finally {
        saving.value = false;
    }
}

async function openEditAlert(place: ParkingPlace) {
    const alert = await alertController.create({
        header: `Modifier ${place.numero}`,
        inputs: [
            {
                name: 'zone',
                type: 'text',
                value: place.zone,
                placeholder: 'Zone (Sous-sol, Extérieur, VIP, Électrique)'
            },
            {
                name: 'tarif',
                type: 'number',
                value: String(place.tarif_horaire),
                placeholder: 'Tarif horaire en Ar'
            }
        ],
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            {
                text: 'Enregistrer',
                handler: async (data) => {
                    try {
                        await updateParkingPlace(place.id!, {
                            zone: data.zone,
                            tarif_horaire: Number(data.tarif)
                        });
                        await showToast(`Place ${place.numero} mise à jour.`, 'success');
                    } catch (err: any) {
                        await showToast(err.message || 'Erreur de modification.', 'danger');
                    }
                }
            }
        ]
    });
    await alert.present();
}

async function confirmDelete(place: ParkingPlace) {
    const alert = await alertController.create({
        header: 'Supprimer la place',
        message: `Confirmer la suppression définitive de la place ${place.numero} ?`,
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            {
                text: 'Supprimer',
                role: 'destructive',
                handler: async () => {
                    try {
                        await deleteParkingPlace(place);
                        await showToast(`Place ${place.numero} supprimée.`, 'warning');
                    } catch (err: any) {
                        await showToast(err.message || 'Suppression impossible.', 'danger');
                    }
                }
            }
        ]
    });
    await alert.present();
}
</script>