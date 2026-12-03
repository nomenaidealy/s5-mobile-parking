<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Clients & Vérification KYC</ion-title>
                <ion-buttons slot="end" v-if="pendingCount > 0">
                    <ion-badge color="warning" style="margin-right: 12px; padding: 6px 10px;">
                        {{ pendingCount }} à vérifier
                    </ion-badge>
                </ion-buttons>
            </ion-toolbar>

            <ion-toolbar>
                <ion-searchbar v-model="searchQuery" placeholder="Rechercher par nom, plaque ou email..."
                    :debounce="150" />
            </ion-toolbar>

            <ion-toolbar>
                <ion-segment v-model="selectedFilter" scrollable>
                    <ion-segment-button value="tous">
                        <ion-label>Tous ({{ clients.length }})</ion-label>
                    </ion-segment-button>
                    <ion-segment-button value="en_attente">
                        <ion-label>À vérifier ({{ pendingCount }})</ion-label>
                    </ion-segment-button>
                    <ion-segment-button value="valide">
                        <ion-label>Validés</ion-label>
                    </ion-segment-button>
                    <ion-segment-button value="refuse">
                        <ion-label>Refusés</ion-label>
                    </ion-segment-button>
                </ion-segment>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding-vertical">
            <div v-if="loading" class="ion-text-center ion-padding">
                <ion-spinner name="crescent" />
                <p>Chargement des clients...</p>
            </div>

            <ion-list v-else-if="filteredClients.length > 0" lines="full">
                <ion-item v-for="client in filteredClients" :key="client.uid" button detail
                    @click="openClientDetail(client.uid)">
                    <ion-icon :icon="personCircleOutline" slot="start" size="large" color="primary" />
                    <ion-label>
                        <h2><strong>{{ client.nom_complet }}</strong></h2>
                        <p>Plaque : <strong>{{ client.plaque_defaut || 'Non renseignée' }}</strong></p>
                        <p>{{ client.telephone }} • {{ client.email }}</p>
                    </ion-label>
                    <kyc-status-badge slot="end" :statut="client.kyc_statut" />
                </ion-item>
            </ion-list>

            <div v-else class="ion-text-center ion-padding" style="margin-top: 40px; color: var(--ion-color-medium);">
                <ion-icon :icon="peopleOutline" style="font-size: 48px;" />
                <p>Aucun client trouvé pour ce filtre.</p>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonBadge, IonSearchbar,
    IonSegment, IonSegmentButton, IonLabel, IonContent, IonList, IonItem, IonIcon, IonSpinner
} from '@ionic/vue';
import { personCircleOutline, peopleOutline } from 'ionicons/icons';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { UserProfile } from '@/types/parking';
import KycStatusBadge from '@/components/KycStatusBadge.vue';

const router = useRouter();
const clients = ref<UserProfile[]>([]);
const loading = ref(true);
const searchQuery = ref('');
const selectedFilter = ref<'tous' | 'en_attente' | 'valide' | 'refuse'>('tous');

const q = query(collection(db, 'users'), where('role', '==', 'client'));

const unsubscribe = onSnapshot(q, (snapshot) => {
    clients.value = snapshot.docs.map((doc) => ({
        uid: doc.id,
        ...doc.data()
    })) as UserProfile[];
    loading.value = false;
},
    (error) => {
        console.error('Erreur Firestore ClientsListPage : ', error);
        loading.value = false;
    });

onUnmounted(() => unsubscribe());

const pendingCount = computed(
    () => clients.value.filter((c) => c.kyc_statut === 'en_attente').length
);

const filteredClients = computed(() => {
    return clients.value.filter((c) => {
        const matchesStatus =
            selectedFilter.value === 'tous' || c.kyc_statut === selectedFilter.value;

        const term = searchQuery.value.trim().toLowerCase();
        const matchesSearch =
            !term ||
            c.nom_complet?.toLowerCase().includes(term) ||
            c.plaque_defaut?.toLowerCase().includes(term) ||
            c.email?.toLowerCase().includes(term);

        return matchesStatus && matchesSearch;
    });
});

function openClientDetail(uid: string) {
    router.push(`/gestionnaire/client/${uid}`);
}
</script>