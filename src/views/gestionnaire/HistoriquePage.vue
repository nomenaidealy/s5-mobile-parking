<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Historique</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="seDeconnecter" aria-label="Se déconnecter">
                        <ion-icon slot="icon-only" :icon="logOutOutline" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
            <ion-toolbar>
                <ion-segment v-model="periode">
                    <ion-segment-button value="jour"><ion-label>Jour</ion-label></ion-segment-button>
                    <ion-segment-button value="semaine"><ion-label>7 j</ion-label></ion-segment-button>
                    <ion-segment-button value="mois"><ion-label>30 j</ion-label></ion-segment-button>
                </ion-segment>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <div v-if="loading" class="vide">
                <ion-spinner name="crescent" />
            </div>

            <template v-else>
                <div class="carte centre">
                    <p class="titre-section">Recette</p>
                    <p class="montant">{{ formatTarif(recette) }}</p>
                </div>

                <div class="stats">
                    <div class="stat">
                        <p class="stat-valeur">{{ sessions.length }}</p>
                        <p class="stat-libelle">sessions</p>
                    </div>
                    <div class="stat">
                        <p class="stat-valeur">{{ nbSansReservation }}</p>
                        <p class="stat-libelle">tickets</p>
                    </div>
                </div>

                <p class="titre-section">Paiements</p>
                <ion-list lines="full" class="carte">
                    <ion-item v-for="ligne in parMode" :key="ligne.mode">
                        <ion-label>{{ ligne.libelle }}</ion-label>
                        <ion-note slot="end">{{ ligne.nombre }} · {{ formatTarif(ligne.montant) }}</ion-note>
                    </ion-item>
                    <ion-item v-if="totalMajorations > 0">
                        <ion-label>Dont majorations</ion-label>
                        <ion-note slot="end">{{ formatTarif(totalMajorations) }}</ion-note>
                    </ion-item>
                </ion-list>

                <template v-if="parGestionnaire.length > 0">
                    <p class="titre-section">Encaissé par</p>
                    <ion-list lines="full" class="carte">
                        <ion-item v-for="ligne in parGestionnaire" :key="ligne.uid">
                            <ion-label>{{ ligne.nom }}</ion-label>
                            <ion-note slot="end">{{ ligne.nombre }} · {{ formatTarif(ligne.montant) }}</ion-note>
                        </ion-item>
                    </ion-list>
                </template>

                <p class="titre-section">Sessions</p>
                <ion-list v-if="sessions.length > 0" lines="full" class="carte">
                    <ion-item v-for="s in sessions" :key="s.id">
                        <ion-badge slot="start" color="medium" class="badge-place">{{ s.place_numero }}</ion-badge>
                        <ion-label>
                            <h2>{{ s.plaque_vehicule }}</h2>
                            <p>{{ formatDateTime(s.heure_sortie_reelle) }}</p>
                            <p v-if="s.mode_paiement">
                                {{ LIBELLES_PAIEMENT[s.mode_paiement] }}<span v-if="s.encaisse_par"> · {{ s.encaisse_par.nom }}</span>
                            </p>
                            <ion-text v-if="s.ticket_perdu" color="danger"><p>Ticket perdu</p></ion-text>
                        </ion-label>
                        <ion-note slot="end" class="montant-ligne">{{ formatTarif(s.montant_total) }}</ion-note>
                    </ion-item>
                </ion-list>

                <div v-else class="vide">
                    <ion-icon :icon="receiptOutline" />
                    <p>Aucune session.</p>
                </div>
            </template>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import {
    IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonSegment, IonSegmentButton, IonLabel,
    IonList, IonItem, IonNote, IonBadge, IonIcon, IonSpinner, IonText
} from '@ionic/vue';
import { receiptOutline, logOutOutline } from 'ionicons/icons';
import { useRouter } from 'vue-router';
import { deconnecterUtilisateur } from '@/services/authService';
import { collection, onSnapshot, query, Timestamp, where, type Unsubscribe } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { ModePaiement, Reservation } from '@/types/parking';
import { formatDateTime, formatTarif } from '@/utils/format';
import { LIBELLES_PAIEMENT } from '@/utils/tarification';

type Periode = 'jour' | 'semaine' | 'mois';

const router = useRouter();

async function seDeconnecter() {
    await deconnecterUtilisateur();
    router.replace('/login');
}

const periode = ref<Periode>('jour');
const sessions = ref<Reservation[]>([]);
const loading = ref(true);
let stop: Unsubscribe | null = null;

function debutPeriode(p: Periode): Date {
    const debut = new Date();
    debut.setHours(0, 0, 0, 0);
    if (p === 'semaine') debut.setDate(debut.getDate() - 6);
    if (p === 'mois') debut.setDate(debut.getDate() - 29);
    return debut;
}

watch(
    periode,
    (p) => {
        if (stop) stop();
        loading.value = true;
        stop = onSnapshot(
            query(collection(db, 'reservations'), where('heure_sortie_reelle', '>=', Timestamp.fromDate(debutPeriode(p)))),
            (snap) => {
                const liste = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Reservation[];
                const terminees = liste.filter((r) => r.statut === 'terminee');
                terminees.sort((a, b) => b.heure_sortie_reelle!.toMillis() - a.heure_sortie_reelle!.toMillis());
                sessions.value = terminees;
                loading.value = false;
            },
            (err) => {
                console.error('Erreur historique :', err);
                loading.value = false;
            }
        );
    },
    { immediate: true }
);

onUnmounted(() => {
    if (stop) stop();
});

const MODES: ModePaiement[] = ['especes', 'mobile_money', 'carte'];

const recette = computed(() => sessions.value.reduce((total, s) => total + (s.montant_total || 0), 0));

const totalMajorations = computed(() => sessions.value.reduce((total, s) => total + (s.majoration || 0), 0));

const nbSansReservation = computed(() => sessions.value.filter((s) => !s.id_client).length);

const parMode = computed(() =>
    MODES.map((mode) => {
        const sessionsDuMode = sessions.value.filter((s) => s.mode_paiement === mode);
        return {
            mode: mode,
            libelle: LIBELLES_PAIEMENT[mode],
            nombre: sessionsDuMode.length,
            montant: sessionsDuMode.reduce((total, s) => total + s.montant_total, 0)
        };
    })
);

const parGestionnaire = computed(() => {
    const lignes: { uid: string; nom: string; nombre: number; montant: number }[] = [];
    for (const session of sessions.value) {
        if (!session.encaisse_par) continue;
        let ligne = lignes.find((l) => l.uid === session.encaisse_par!.uid);
        if (!ligne) {
            ligne = { uid: session.encaisse_par.uid, nom: session.encaisse_par.nom, nombre: 0, montant: 0 };
            lignes.push(ligne);
        }
        ligne.nombre++;
        ligne.montant += session.montant_total;
    }
    return lignes;
});
</script>

<style scoped>
.montant-ligne {
    font-weight: 600;
    color: var(--ion-color-primary);
}
</style>
