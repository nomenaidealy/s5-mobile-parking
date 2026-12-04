<template>
    <ion-page class="pro page-places">
        <ion-content :fullscreen="true" class="fond">
            <div class="conteneur">
                <header class="entete">
                    <div class="entete-haut">
                        <span class="pastille">
                            <ion-icon :icon="gridOutline" />
                            Administration
                        </span>
                        <button class="btn-icone" aria-label="Se déconnecter" @click="seDeconnecter">
                            <ion-icon :icon="logOutOutline" />
                        </button>
                    </div>
                    <h1 class="titre">Places</h1>
                    <p class="aide">Ajoutez, déplacez ou supprimez des places.</p>
                </header>

                <section class="chiffres">
                    <div class="chiffre chiffre-fonce">
                        <span class="chiffre-icone"><ion-icon :icon="gridOutline" /></span>
                        <p class="chiffre-valeur">{{ places.length }}</p>
                        <p class="chiffre-libelle">places</p>
                    </div>
                    <div class="chiffre">
                        <span class="chiffre-icone"><ion-icon :icon="checkmarkCircleOutline" /></span>
                        <p class="chiffre-valeur">{{ compter('libre') }}</p>
                        <p class="chiffre-libelle">libres</p>
                    </div>
                    <div class="chiffre">
                        <span class="chiffre-icone"><ion-icon :icon="carSportOutline" /></span>
                        <p class="chiffre-valeur">{{ compter('occupee') + compter('reservee') }}</p>
                        <p class="chiffre-libelle">prises</p>
                    </div>
                </section>

                <div class="onglets onglets-defilants">
                    <button :class="['onglet', { actif: selectedZone === 'toutes' }]" @click="selectedZone = 'toutes'">
                        Toutes <span class="onglet-compteur">{{ places.length }}</span>
                    </button>
                    <button v-for="zone in nomsZones" :key="zone" :class="['onglet', { actif: selectedZone === zone }]"
                        @click="selectedZone = zone">
                        {{ zone }}
                    </button>
                </div>

                <div v-if="loading" class="chargement"><ion-spinner name="crescent" /></div>

                <div v-else-if="filteredPlaces.length > 0" class="grille">
                    <div v-for="place in filteredPlaces" :key="place.id" :class="['ligne', apparence(place.statut).bord]">
                        <span :class="['ligne-carre', apparence(place.statut).carre]">{{ place.numero }}</span>
                        <div class="ligne-infos">
                            <div class="ligne-haut">
                                <p class="ligne-titre">{{ place.zone }}</p>
                                <span :class="['etiquette', apparence(place.statut).etiquette]">{{ LIBELLES_STATUT[place.statut] }}</span>
                            </div>
                            <p class="ligne-sous">{{ formatTarif(place.tarif_horaire) }} / h</p>
                        </div>
                        <div class="ligne-actions">
                            <button class="btn-icone" aria-label="Changer la zone" @click="openEditAlert(place)">
                                <ion-icon :icon="createOutline" />
                            </button>
                            <button class="btn-icone btn-icone-danger" aria-label="Supprimer"
                                :disabled="place.statut !== 'libre'" @click="confirmDelete(place)">
                                <ion-icon :icon="trashOutline" />
                            </button>
                        </div>
                    </div>
                </div>

                <div v-else class="vide">
                    <div class="vide-icone"><ion-icon :icon="gridOutline" /></div>
                    <p class="vide-titre">Aucune place</p>
                    <p class="vide-texte">Ajoutez une première place avec le bouton +.</p>
                </div>
            </div>

            <button class="btn-flottant" aria-label="Ajouter une place" @click="openCreateModal">
                <ion-icon :icon="addOutline" />
            </button>

            <ion-modal class="pro page-places" :is-open="isModalOpen" @didDismiss="isModalOpen = false">
                <ion-header class="ion-no-border">
                    <ion-toolbar class="barre">
                        <ion-buttons slot="end">
                            <ion-button @click="isModalOpen = false">Fermer</ion-button>
                        </ion-buttons>
                    </ion-toolbar>
                </ion-header>
                <ion-content class="fond">
                    <div class="conteneur">
                        <header class="entete">
                            <span class="pastille"><ion-icon :icon="addOutline" /> Nouvelle place</span>
                            <h1 class="titre">Ajouter</h1>
                            <p class="aide">Le tarif est celui du type d'espace choisi.</p>
                        </header>
                        <div class="bloc">
                            <ion-input v-model="newPlace.numero" label="Numéro" label-placement="stacked" fill="outline"
                                placeholder="S-01" class="champ" />
                            <ion-select v-model="newPlace.zone" label="Type d'espace" label-placement="stacked" fill="outline"
                                interface="popover" class="champ">
                                <ion-select-option v-for="zone in nomsZones" :key="zone" :value="zone">{{ zone }}</ion-select-option>
                            </ion-select>
                            <p v-if="zones[newPlace.zone]" class="message message-info">{{ formatTarif(zones[newPlace.zone].tarif_horaire) }} / h</p>
                            <p v-if="!tarifExiste" class="message message-alerte">Enregistrez d'abord les tarifs.</p>
                            <ion-button expand="block" class="btn-principal" :disabled="saving" @click="handleCreatePlace">
                                <ion-spinner v-if="saving" name="crescent" slot="start" />
                                Ajouter la place
                            </ion-button>
                        </div>
                    </div>
                </ion-content>
            </ion-modal>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';
import {
    IonPage, IonHeader, IonToolbar, IonButtons, IonButton, IonIcon, IonContent, IonSpinner, IonModal, IonInput,
    IonSelect, IonSelectOption, alertController, toastController
} from '@ionic/vue';
import {
    addOutline, createOutline, trashOutline, gridOutline, logOutOutline, checkmarkCircleOutline, carSportOutline
} from 'ionicons/icons';
import { useRouter } from 'vue-router';
import { deconnecterUtilisateur } from '@/services/authService';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { ParkingPlace, PlaceStatut, PlaceZone } from '@/types/parking';
import { addParkingPlace, changerZonePlace, deleteParkingPlace, type ParkingPlaceFormData } from '@/services/adminService';
import { useTarification } from '@/composables/useTarification';
import { formatTarif } from '@/utils/format';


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

const { zones, nomsZones, existe: tarifExiste } = useTarification();

const newPlace = ref<ParkingPlaceFormData>({
    numero: '',
    zone: ''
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

function compter(statut: PlaceStatut): number {
    return places.value.filter((p) => p.statut === statut).length;
}

function apparence(statut: PlaceStatut): { bord: string; carre: string; etiquette: string } {
    if (statut === 'libre') return { bord: 'bord-lime', carre: 'carre-lime', etiquette: 'etiquette-ok' };
    if (statut === 'reservee') return { bord: 'bord-alerte', carre: 'carre-alerte', etiquette: 'etiquette-alerte' };
    return { bord: 'bord-navy', carre: 'carre-fonce', etiquette: 'etiquette-navy' };
}

async function showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await toastController.create({ message, duration: 2500, color });
    await toast.present();
}

function openCreateModal() {
    newPlace.value = { numero: '', zone: nomsZones.value[0] || '' };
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
        header: `Type de la place ${place.numero}`,
        inputs: nomsZones.value.map((zone) => ({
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
