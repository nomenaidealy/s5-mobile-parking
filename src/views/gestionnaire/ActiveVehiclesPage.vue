<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Véhicules en cours</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="seDeconnecter" aria-label="Se déconnecter">
                        <ion-icon slot="icon-only" :icon="logOutOutline" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <!-- Compteurs rapides -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                <ion-card style="margin: 0; text-align: center;">
                    <ion-card-content>
                        <h2 style="font-size: 1.8rem; font-weight: bold; color: var(--ion-color-primary); margin: 0;">
                            {{ activeSessions.length }}
                        </h2>
                        <p style="margin: 4px 0 0; font-size: 0.85rem;">Véhicules garés</p>
                    </ion-card-content>
                </ion-card>

                <ion-card style="margin: 0; text-align: center;">
                    <ion-card-content>
                        <h2 style="font-size: 1.8rem; font-weight: bold; color: #16a34a; margin: 0;">
                            {{ freePlacesCount }} / {{ totalPlacesCount }}
                        </h2>
                        <p style="margin: 4px 0 0; font-size: 0.85rem;">Places libres</p>
                    </ion-card-content>
                </ion-card>
            </div>

            <div v-if="loading" class="ion-text-center ion-padding">
                <ion-spinner name="crescent" />
                <p>Chargement des sessions...</p>
            </div>

            <ion-list v-else-if="activeSessions.length > 0" lines="full">
                <ion-item v-for="session in activeSessions" :key="session.id" button detail
                    @click="openSession(session.id!)">
                    <ion-badge slot="start" color="primary" style="padding: 8px 10px; font-size: 0.9rem;">
                        {{ session.place_numero }}
                    </ion-badge>
                    <ion-label>
                        <h2><strong>{{ session.plaque_vehicule }}</strong> — {{ session.client_nom }}</h2>
                        <p>Entrée : {{ formatDateTime(session.heure_entree_reelle) }}</p>
                        <p style="color: var(--ion-color-primary); font-weight: 600;">
                            Durée : {{ getElapsedDuration(session.heure_entree_reelle) }} • Est. {{
                                getEstimatedPrice(session) }} Ar
                        </p>
                    </ion-label>
                </ion-item>
            </ion-list>

            <div v-else class="ion-text-center ion-padding" style="margin-top: 40px; color: var(--ion-color-medium);">
                <ion-icon :icon="carSportOutline" style="font-size: 48px;" />
                <p>Aucun véhicule stationné actuellement.</p>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonCard, IonCardContent, IonList, IonItem, IonBadge, IonLabel, IonIcon, IonSpinner
} from '@ionic/vue';
import { carSportOutline, logOutOutline } from 'ionicons/icons';
import { deconnecterUtilisateur } from '@/services/authService';
import { collection, onSnapshot, query, where, Timestamp } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { ParkingPlace, Reservation } from '@/types/parking';
import { formatDateTime, calculateParkingFee } from '@/utils/format';

const router = useRouter();
const activeSessions = ref<Reservation[]>([]);
const places = ref<ParkingPlace[]>([]);
const loading = ref(true);
const nowTick = ref(Date.now());

// Actualiser l'affichage des durées/tarifs chaque minute
const timer = setInterval(() => {
    nowTick.value = Date.now();
}, 60000);

const unsubSessions = onSnapshot(
    query(collection(db, 'reservations'), where('statut', '==', 'en_cours')),
    (snap) => {
        activeSessions.value = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Reservation[];
        loading.value = false;
    },
    (error) => {
        console.error('Erreur Firestore sessions actives : ', error);
        loading.value = false;
    }
);

const unsubPlaces = onSnapshot(collection(db, 'places'), (snap) => {
    places.value = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as ParkingPlace[];
});

onUnmounted(() => {
    clearInterval(timer);
    unsubSessions();
    unsubPlaces();
});

const totalPlacesCount = computed(() => places.value.length);
const freePlacesCount = computed(() => places.value.filter((p) => p.statut === 'libre').length);

function getElapsedDuration(entryTs: any): string {
    if (!entryTs?.toMillis) return '—';
    const diffMin = Math.max(1, Math.floor((nowTick.value - entryTs.toMillis()) / 60000));
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    return h > 0 ? `${h}h ${m.toString().padStart(2, '0')}min` : `${m} min`;
}

function getEstimatedPrice(session: Reservation): string {
    if (!session.heure_entree_reelle) return '0';
    const place = places.value.find((p) => p.id === session.id_place);
    const tarif = session.tarif_horaire ?? place?.tarif_horaire ?? 0;
    const amount = calculateParkingFee(session.heure_entree_reelle as Timestamp, tarif, nowTick.value);
    return amount.toLocaleString('fr-FR');
}

async function seDeconnecter() {
    await deconnecterUtilisateur();
    router.replace('/login');
}

function openSession(id: string) {
    router.push(`/gestionnaire/session/${id}`);
}
</script>