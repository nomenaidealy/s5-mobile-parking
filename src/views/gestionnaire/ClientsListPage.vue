<template>
    <ion-page class="pro page-clients">
        <ion-content :fullscreen="true" class="fond">
            <div class="conteneur">
                <header class="entete">
                    <div class="entete-haut">
                        <span class="pastille">
                            <ion-icon :icon="peopleOutline" />
                            Identités
                        </span>
                        <button class="btn-icone" aria-label="Se déconnecter" @click="seDeconnecter">
                            <ion-icon :icon="logOutOutline" />
                        </button>
                    </div>
                    <h1 class="titre">Clients</h1>
                    <p class="aide">Vérifiez les pièces d'identité envoyées.</p>
                </header>

                <ion-searchbar v-model="searchQuery" placeholder="Nom, plaque ou e-mail" :debounce="150" class="recherche" />

                <div class="onglets onglets-defilants">
                    <button :class="['onglet', { actif: selectedFilter === 'tous' }]" @click="selectedFilter = 'tous'">
                        Tous <span class="onglet-compteur">{{ clients.length }}</span>
                    </button>
                    <button :class="['onglet', { actif: selectedFilter === 'en_attente' }]" @click="selectedFilter = 'en_attente'">
                        À vérifier <span class="onglet-compteur">{{ pendingCount }}</span>
                    </button>
                    <button :class="['onglet', { actif: selectedFilter === 'valide' }]" @click="selectedFilter = 'valide'">
                        Validés
                    </button>
                    <button :class="['onglet', { actif: selectedFilter === 'refuse' }]" @click="selectedFilter = 'refuse'">
                        Refusés
                    </button>
                </div>

                <div v-if="loading" class="chargement"><ion-spinner name="crescent" /></div>

                <div v-else-if="filteredClients.length > 0" class="grille">
                    <button v-for="client in filteredClients" :key="client.uid"
                        :class="['ligne', 'ligne-cliquable', client.kyc_statut === 'en_attente' ? 'bord-alerte' : 'bord-gris']"
                        @click="openClientDetail(client.uid)">
                        <span :class="['ligne-carre', client.kyc_statut === 'en_attente' ? 'carre-alerte' : '']">
                            {{ initiales(client.nom_complet) }}
                        </span>
                        <div class="ligne-infos">
                            <div class="ligne-haut">
                                <p class="ligne-titre">{{ client.nom_complet || 'Sans nom' }}</p>
                                <kyc-status-badge :statut="client.kyc_statut" />
                            </div>
                            <p class="ligne-sous">{{ client.email }}</p>
                            <div v-if="client.plaque_defaut" class="ligne-bas">
                                <span class="plaque">{{ client.plaque_defaut }}</span>
                            </div>
                        </div>
                        <ion-icon :icon="chevronForwardOutline" class="ligne-fleche" />
                    </button>
                </div>

                <div v-else class="vide">
                    <div class="vide-icone"><ion-icon :icon="peopleOutline" /></div>
                    <p class="vide-titre">Aucun client</p>
                    <p class="vide-texte">Aucun client ne correspond à ce filtre.</p>
                </div>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonSearchbar, IonContent, IonIcon, IonSpinner
} from '@ionic/vue';
import { peopleOutline, logOutOutline, chevronForwardOutline } from 'ionicons/icons';
import { deconnecterUtilisateur } from '@/services/authService';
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

async function seDeconnecter() {
    await deconnecterUtilisateur();
    router.replace('/login');
}

function initiales(nom: string): string {
    const mots = (nom || '?').trim().split(' ').filter((m) => m.length > 0);
    if (mots.length === 0) return '?';
    if (mots.length === 1) return mots[0].charAt(0).toUpperCase();
    return (mots[0].charAt(0) + mots[mots.length - 1].charAt(0)).toUpperCase();
}

function openClientDetail(uid: string) {
    router.push(`/gestionnaire/client/${uid}`);
}
</script>
