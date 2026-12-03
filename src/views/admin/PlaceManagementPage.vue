<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Places</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="openCreateModal" aria-label="Ajouter une place">
                        <ion-icon slot="icon-only" :icon="addOutline" />
                    </ion-button>
                    <ion-button @click="seDeconnecter" aria-label="Se déconnecter">
                        <ion-icon slot="icon-only" :icon="logOutOutline" />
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
            <div v-if="loading" class="vide">
                <ion-spinner name="crescent" />
            </div>

            <ion-list v-else-if="filteredPlaces.length > 0" lines="full" class="carte">
                <ion-item v-for="place in filteredPlaces" :key="place.id">
                    <ion-badge slot="start" :color="getStatusColor(place.statut)" class="badge-place">
                        {{ place.numero }}
                    </ion-badge>
                    <ion-label>
                        <h2>{{ place.zone }}</h2>
                        <p>{{ formatTarif(place.tarif_horaire) }} / h · {{ LIBELLES_STATUT[place.statut] }}</p>
                    </ion-label>
                    <ion-buttons slot="end">
                        <ion-button fill="clear" color="primary" aria-label="Changer la zone" @click="openEditAlert(place)">
                            <ion-icon :icon="createOutline" slot="icon-only" />
                        </ion-button>
                        <ion-button fill="clear" color="danger" aria-label="Supprimer" :disabled="place.statut !== 'libre'"
                            @click="confirmDelete(place)">
                            <ion-icon :icon="trashOutline" slot="icon-only" />
                        </ion-button>
                    </ion-buttons>
                </ion-item>
            </ion-list>

            <div v-else class="vide">
                <ion-icon :icon="gridOutline" />
                <p>Aucune place.</p>
                <ion-button fill="outline" @click="openCreateModal">Ajouter</ion-button>
            </div>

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
                    <ion-input v-model="newPlace.numero" label="Numéro" label-placement="stacked" fill="outline"
                        placeholder="S-01" class="champ" />
                    <ion-select v-model="newPlace.zone" label="Type d'espace" label-placement="stacked" fill="outline"
                        interface="popover" class="champ">
                        <ion-select-option v-for="zone in ZONES" :key="zone" :value="zone">{{ zone }}</ion-select-option>
                    </ion-select>
                    <p class="aide">{{ formatTarif(zones[newPlace.zone as PlaceZone].tarif_horaire) }} / h</p>
                    <ion-text v-if="!tarifExiste" color="warning">
                        <p>Enregistrez d'abord les tarifs.</p>
                    </ion-text>
                    <ion-button expand="block" :disabled="saving" @click="handleCreatePlace">
                        <ion-spinner v-if="saving" name="crescent" slot="start" />
                        Ajouter la place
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
    IonLabel, IonContent, IonList, IonItem, IonBadge, IonSpinner, IonModal, IonInput, IonSelect, IonSelectOption, IonText, alertController,
} from '@ionic/vue';
import { addOutline, createOutline, trashOutline, gridOutline, logOutOutline } from 'ionicons/icons';
import { useRouter } from 'vue-router';
import { deconnecterUtilisateur } from '@/services/authService';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { PLACE_ZONES, type ParkingPlace, type PlaceStatut, type PlaceZone } from '@/types/parking';
import { addParkingPlace, changerZonePlace, deleteParkingPlace, type ParkingPlaceFormData } from '@/services/adminService';
import { useTarification } from '@/composables/useTarification';
import { formatTarif } from '@/utils/format';

const ZONES = PLACE_ZONES;

const LIBELLES_STATUT: Record<PlaceStatut, string> = {
    libre: 'libre',
    reservee: 'réservée',
    occupee: 'occupée'
};

const router = useRouter();

async function seDeconnecter() {
    await deconnecterUtilisateur();
    router.replace('/login');
}

const places = ref<ParkingPlace[]>([]);
const loading = ref(true);
const saving = ref(false);
const isModalOpen = ref(false);
const selectedZone = ref<'toutes' | PlaceZone>('toutes');

const { zones, existe: tarifExiste } = useTarification();

const newPlace = ref<ParkingPlaceFormData>({
    numero: '',
    zone: 'Sous-sol'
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
    newPlace.value = { numero: '', zone: 'Sous-sol' };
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
        header: `Place ${place.numero}`,
        inputs: ZONES.map((zone) => ({
            type: 'radio' as const,
            label: `${zone} — ${formatTarif(zones.value[zone].tarif_horaire)} / h`,
            value: zone,
            checked: zone === place.zone
        })),
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            {
                text: 'Enregistrer',
                handler: async (zone: PlaceZone) => {
                    if (zone === place.zone) return;
                    try {
                        await changerZonePlace(place.id!, zone);
                        await showToast(`Place ${place.numero} déplacée en zone ${zone}.`, 'success');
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