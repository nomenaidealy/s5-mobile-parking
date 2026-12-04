<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Véhicules</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="seDeconnecter" aria-label="Se déconnecter">
                        <ion-icon slot="icon-only" :icon="logOutOutline" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
            <ion-toolbar>
                <ion-segment v-model="onglet">
                    <ion-segment-button value="gares">
                        <ion-label>Garés ({{ activeSessions.length }})</ion-label>
                    </ion-segment-button>
                    <ion-segment-button value="a_venir">
                        <ion-label>À venir ({{ upcoming.length }})</ion-label>
                    </ion-segment-button>
                </ion-segment>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <div class="stats">
                <div class="stat">
                    <p class="stat-valeur">{{ activeSessions.length }}</p>
                    <p class="stat-libelle">garés</p>
                </div>
                <div class="stat">
                    <p class="stat-valeur">{{ freePlacesCount }} / {{ totalPlacesCount }}</p>
                    <p class="stat-libelle">libres</p>
                </div>
            </div>

            <div v-if="loading" class="ion-text-center ion-padding">
                <ion-spinner name="crescent" />
                <p>Chargement des sessions...</p>
            </div>

            <template v-else-if="onglet === 'gares'">
                <ion-list v-if="activeSessions.length > 0" lines="full" class="carte">
                    <ion-item v-for="session in activeSessions" :key="session.id" button detail
                        @click="openSession(session.id!)">
                        <ion-badge slot="start" color="primary" class="badge-place">
                            {{ session.place_numero }}
                        </ion-badge>
                        <ion-label>
                            <h2><strong>{{ session.plaque_vehicule }}</strong> — {{ session.client_nom }}</h2>
                            <p>
                                {{ formatDateTime(session.heure_entree_reelle) }}
                                <ion-badge v-if="!session.id_client" color="medium">Ticket</ion-badge>
                                <ion-badge v-if="estEnDepassement(session, nowTick)" color="danger">Dépassement</ion-badge>
                            </p>
                            <p>
                                {{ getElapsedDuration(session.heure_entree_reelle) }} · ~ {{
                                    formatTarif(getEstimatedPrice(session)) }}
                            </p>
                        </ion-label>
                    </ion-item>
                </ion-list>

                <div v-else class="vide">
                    <ion-icon :icon="carSportOutline" />
                    <p>Aucun véhicule garé.</p>
                </div>
            </template>

            <template v-else>
                <ion-list v-if="upcoming.length > 0" lines="full" class="carte">
                    <ion-item v-for="r in upcoming" :key="r.id">
                        <ion-badge slot="start" color="warning" class="badge-place">
                            {{ r.place_numero }}
                        </ion-badge>
                        <ion-label>
                            <h2><strong>{{ r.plaque_vehicule }}</strong> — {{ r.client_nom }}</h2>
                            <p>{{ formatDateTime(r.date_debut_prevue) }} · {{ r.duree_prevue_heures }} h</p>
                            <p>
                                <ion-badge :color="etatArrivee(r).couleur">{{ etatArrivee(r).texte }}</ion-badge>
                                <ion-badge v-if="etatPiece(r)" :color="etatPiece(r)!.couleur">{{ etatPiece(r)!.texte }}</ion-badge>
                            </p>
                        </ion-label>
                    </ion-item>
                </ion-list>

                <div v-else class="vide">
                    <ion-icon :icon="calendarOutline" />
                    <p>Aucune arrivée prévue.</p>
                </div>
            </template>

            <ion-fab slot="fixed" vertical="bottom" horizontal="end">
                <ion-fab-button @click="ouvrirEntreeSansReservation" aria-label="Entrée sans réservation">
                    <ion-icon :icon="addOutline" />
                </ion-fab-button>
            </ion-fab>

            <ion-modal :is-open="modalOuvert" @didDismiss="modalOuvert = false">
                <ion-header>
                    <ion-toolbar>
                        <ion-title>Entrée libre</ion-title>
                        <ion-buttons slot="end">
                            <ion-button @click="modalOuvert = false">Fermer</ion-button>
                        </ion-buttons>
                    </ion-toolbar>
                </ion-header>
                <ion-content class="ion-padding">
                    <p v-if="placesLibres.length === 0" class="vide">
                        Aucune place libre.
                    </p>
                    <template v-else>
                        <ion-select v-model="entree.placeId" label="Place" label-placement="stacked" fill="outline"
                            interface="action-sheet" class="champ">
                            <ion-select-option v-for="p in placesLibres" :key="p.id" :value="p.id">
                                {{ p.numero }} — {{ p.zone }} — {{ formatTarif(p.tarif_horaire) }} / h
                            </ion-select-option>
                        </ion-select>
                        <ion-input v-model="entree.plaque" label="Plaque" label-placement="stacked"
                            fill="outline" placeholder="1234 TBA" class="champ" />
                        <ion-input v-model="entree.nom" label="Nom (facultatif)" label-placement="stacked"
                            fill="outline" class="champ" />
                        <ion-button expand="block" :disabled="enregistrement || !entree.placeId || !entree.plaque.trim()"
                            @click="validerEntreeSansReservation">
                            <ion-spinner v-if="enregistrement" name="crescent" />
                            <span v-else>Valider l'entrée</span>
                        </ion-button>
                    </template>
                </ion-content>
            </ion-modal>

            <ion-modal :is-open="ticket !== null" @didDismiss="ticket = null">
                <ion-header>
                    <ion-toolbar>
                        <ion-title>Ticket</ion-title>
                        <ion-buttons slot="end">
                            <ion-button @click="ticket = null">Fermer</ion-button>
                        </ion-buttons>
                    </ion-toolbar>
                </ion-header>
                <ion-content class="ion-padding">
                    <TicketEntree v-if="ticket" :code="ticket.qr_token" :plaque="ticket.plaque_vehicule"
                        :place-numero="ticket.place_numero" :heure-entree="ticket.heure_entree_reelle"
                        :regles="ticket.regles_tarif" />
                </ion-content>
            </ion-modal>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonList,
    IonItem, IonBadge, IonLabel, IonIcon, IonSpinner, IonSegment, IonSegmentButton, IonFab, IonFabButton, IonModal,
    IonSelect, IonSelectOption, IonInput, toastController
} from '@ionic/vue';
import { addOutline, calendarOutline, carSportOutline, logOutOutline } from 'ionicons/icons';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { KycStatut, ParkingPlace, Reservation, UserProfile } from '@/types/parking';
import { formatDateTime, formatTarif } from '@/utils/format';
import { calculerTarif, reglesDeSession } from '@/utils/tarification';
import { useTarification } from '@/composables/useTarification';
import TicketEntree from '@/components/TicketEntree.vue';
import { debutFenetreEntree, estEnDepassement, finFenetreEntree } from '@/config/reglesParking';
import { deconnecterUtilisateur } from '@/services/authService';
import { enregistrerEntreeSansReservation } from '@/services/serviceGestionnaire';

const router = useRouter();
const onglet = ref<'gares' | 'a_venir'>('gares');
const activeSessions = ref<Reservation[]>([]);
const upcoming = ref<Reservation[]>([]);
const places = ref<ParkingPlace[]>([]);
const loading = ref(true);
const nowTick = ref(Date.now());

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

const unsubUpcoming = onSnapshot(
    query(collection(db, 'reservations'), where('statut', '==', 'reservee')),
    (snap) => {
        upcoming.value = (snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Reservation[]).sort(
            (a, b) => a.date_debut_prevue.toMillis() - b.date_debut_prevue.toMillis()
        );
    },
    (error) => console.error('Erreur Firestore réservations à venir : ', error)
);

// Statut KYC réel de chaque client (la copie dans la réservation n'est pas mise à jour)
const kycClients = ref<Record<string, KycStatut>>({});
const unsubClients = onSnapshot(
    query(collection(db, 'users'), where('role', '==', 'client')),
    (snap) => {
        const statuts: Record<string, KycStatut> = {};
        for (const d of snap.docs) {
            statuts[d.id] = (d.data() as UserProfile).kyc_statut;
        }
        kycClients.value = statuts;
    },
    (error) => console.error('Erreur Firestore clients : ', error)
);

const unsubPlaces = onSnapshot(collection(db, 'places'), (snap) => {
    places.value = (snap.docs.map((d) => ({ id: d.id, ...d.data() })) as ParkingPlace[]).sort((a, b) =>
        a.numero.localeCompare(b.numero, 'fr', { numeric: true })
    );
});

onUnmounted(() => {
    clearInterval(timer);
    unsubSessions();
    unsubUpcoming();
    unsubClients();
    unsubPlaces();
});

const totalPlacesCount = computed(() => places.value.length);
const placesLibres = computed(() => places.value.filter((p) => p.statut === 'libre'));
const freePlacesCount = computed(() => placesLibres.value.length);

function getElapsedDuration(entryTs: Reservation['heure_entree_reelle']): string {
    if (!entryTs) return '—';
    const diffMin = Math.max(1, Math.floor((nowTick.value - entryTs.toMillis()) / 60000));
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    return h > 0 ? `${h}h ${m.toString().padStart(2, '0')}min` : `${m} min`;
}

function getEstimatedPrice(session: Reservation): number {
    if (!session.heure_entree_reelle) return 0;
    const place = places.value.find((p) => p.id === session.id_place);
    const regles = reglesDeSession(session, place, zones.value);
    return calculerTarif(session.heure_entree_reelle.toMillis(), nowTick.value, regles, session.duree_prevue_heures)
        .montant_total;
}

function etatPiece(r: Reservation): { texte: string; couleur: string } | null {
    if (!r.id_client) return null;
    const statut = kycClients.value[r.id_client];
    if (statut === 'en_attente') return { texte: 'Pièce à vérifier', couleur: 'warning' };
    if (statut === 'non_soumis' || statut === 'refuse') return { texte: 'Sans pièce valide', couleur: 'danger' };
    return null;
}

function etatArrivee(r: Reservation): { texte: string; couleur: string } {
    if (nowTick.value > finFenetreEntree(r)) return { texte: 'Expirée', couleur: 'medium' };
    if (nowTick.value > r.date_debut_prevue.toMillis()) return { texte: 'En retard', couleur: 'danger' };
    if (nowTick.value >= debutFenetreEntree(r)) return { texte: 'Peut entrer', couleur: 'success' };
    return { texte: 'Prévue', couleur: 'primary' };
}

const { zones } = useTarification();

const modalOuvert = ref(false);
const ticket = ref<Reservation | null>(null);
const enregistrement = ref(false);
const entree = reactive({ placeId: '', plaque: '', nom: '' });

function ouvrirEntreeSansReservation() {
    entree.placeId = placesLibres.value[0]?.id ?? '';
    entree.plaque = '';
    entree.nom = '';
    modalOuvert.value = true;
}

async function validerEntreeSansReservation() {
    enregistrement.value = true;
    try {
        const resultat = await enregistrerEntreeSansReservation(entree.placeId, entree.plaque, entree.nom);
        modalOuvert.value = false;
        const snap = await getDoc(doc(db, 'reservations', resultat.reservationId));
        if (snap.exists()) {
            ticket.value = { id: snap.id, ...snap.data() } as Reservation;
        }
        onglet.value = 'gares';
        const toast = await toastController.create({
            message: `Entrée enregistrée : ${entree.plaque.trim().toUpperCase()}`,
            duration: 2500,
            color: 'success'
        });
        await toast.present();
    } catch (err: any) {
        const toast = await toastController.create({
            message: err.message || "Impossible d'enregistrer l'entrée.",
            duration: 3000,
            color: 'danger'
        });
        await toast.present();
    } finally {
        enregistrement.value = false;
    }
}

async function seDeconnecter() {
    await deconnecterUtilisateur();
    router.replace('/login');
}

function openSession(id: string) {
    router.push(`/gestionnaire/session/${id}`);
}
</script>
