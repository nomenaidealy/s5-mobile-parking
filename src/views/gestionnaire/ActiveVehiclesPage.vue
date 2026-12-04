<template>
    <ion-page class="pro page-vehicules">
        <ion-content :fullscreen="true" class="fond">
            <div class="conteneur">
                <header class="entete">
                    <div class="entete-haut">
                        <span class="pastille">
                            <ion-icon :icon="carSportOutline" />
                            Gestion du parking
                        </span>
                        <button class="btn-icone" aria-label="Se déconnecter" @click="seDeconnecter">
                            <ion-icon :icon="logOutOutline" />
                        </button>
                    </div>
                    <h1 class="titre">Véhicules</h1>
                    <p class="aide">Les véhicules garés et les arrivées prévues.</p>
                </header>

                <section class="chiffres">
                    <div class="chiffre chiffre-fonce">
                        <span class="chiffre-icone"><ion-icon :icon="carSportOutline" /></span>
                        <p class="chiffre-valeur">{{ activeSessions.length }}</p>
                        <p class="chiffre-libelle">garés</p>
                    </div>
                    <div class="chiffre">
                        <span class="chiffre-icone"><ion-icon :icon="calendarOutline" /></span>
                        <p class="chiffre-valeur">{{ upcoming.length }}</p>
                        <p class="chiffre-libelle">à venir</p>
                    </div>
                    <div class="chiffre">
                        <span class="chiffre-icone"><ion-icon :icon="gridOutline" /></span>
                        <p class="chiffre-valeur chiffre-petit">{{ freePlacesCount }} / {{ totalPlacesCount }}</p>
                        <p class="chiffre-libelle">places libres</p>
                    </div>
                </section>

                <div class="onglets">
                    <button :class="['onglet', { actif: onglet === 'gares' }]" @click="onglet = 'gares'">
                        Garés <span class="onglet-compteur">{{ activeSessions.length }}</span>
                    </button>
                    <button :class="['onglet', { actif: onglet === 'a_venir' }]" @click="onglet = 'a_venir'">
                        À venir <span class="onglet-compteur">{{ upcoming.length }}</span>
                    </button>
                </div>

                <div v-if="loading" class="chargement"><ion-spinner name="crescent" /></div>

                <template v-else-if="onglet === 'gares'">
                    <div v-if="activeSessions.length > 0" class="grille">
                        <button v-for="session in activeSessions" :key="session.id"
                            :class="['ligne', 'ligne-cliquable', estEnDepassement(session, nowTick) ? 'bord-rouge' : 'bord-navy']"
                            @click="openSession(session.id!)">
                            <span class="ligne-carre carre-fonce">{{ session.place_numero }}</span>
                            <div class="ligne-infos">
                                <div class="ligne-haut">
                                    <p class="ligne-titre">{{ session.client_nom }}</p>
                                    <span v-if="estEnDepassement(session, nowTick)" class="etiquette etiquette-erreur">Dépassement</span>
                                    <span v-else-if="!session.id_client" class="etiquette">Ticket</span>
                                </div>
                                <p class="ligne-sous">
                                    <span><ion-icon :icon="timeOutline" />{{ getElapsedDuration(session.heure_entree_reelle) }}</span>
                                </p>
                                <div class="ligne-bas">
                                    <span class="plaque">{{ session.plaque_vehicule }}</span>
                                    <span class="ligne-montant">~ {{ formatTarif(getEstimatedPrice(session)) }}</span>
                                </div>
                            </div>
                            <ion-icon :icon="chevronForwardOutline" class="ligne-fleche" />
                        </button>
                    </div>
                    <div v-else class="vide">
                        <div class="vide-icone"><ion-icon :icon="carSportOutline" /></div>
                        <p class="vide-titre">Aucun véhicule garé</p>
                        <p class="vide-texte">Les entrées validées apparaîtront ici.</p>
                    </div>
                </template>

                <template v-else>
                    <div v-if="upcoming.length > 0" class="grille">
                        <div v-for="r in upcoming" :key="r.id" class="ligne bord-lime">
                            <span class="ligne-carre carre-lime">{{ r.place_numero }}</span>
                            <div class="ligne-infos">
                                <div class="ligne-haut">
                                    <p class="ligne-titre">{{ r.client_nom }}</p>
                                    <span :class="['etiquette', etatArrivee(r).classe]">{{ etatArrivee(r).texte }}</span>
                                </div>
                                <p class="ligne-sous">
                                    <span><ion-icon :icon="timeOutline" />{{ formatDateTime(r.date_debut_prevue) }} · {{ r.duree_prevue_heures }} h</span>
                                </p>
                                <div class="ligne-bas">
                                    <span class="plaque">{{ r.plaque_vehicule }}</span>
                                    <span v-if="etatPiece(r)" :class="['etiquette', etatPiece(r)!.classe]">{{ etatPiece(r)!.texte }}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div v-else class="vide">
                        <div class="vide-icone"><ion-icon :icon="calendarOutline" /></div>
                        <p class="vide-titre">Aucune arrivée prévue</p>
                        <p class="vide-texte">Les réservations des clients apparaîtront ici.</p>
                    </div>
                </template>
            </div>

            <button class="btn-flottant" aria-label="Entrée sans réservation" @click="ouvrirEntreeSansReservation">
                <ion-icon :icon="addOutline" />
            </button>

            <ion-modal class="pro page-vehicules" :is-open="modalOuvert" @didDismiss="modalOuvert = false">
                <ion-header class="ion-no-border">
                    <ion-toolbar class="barre">
                        <ion-buttons slot="end">
                            <ion-button @click="modalOuvert = false">Fermer</ion-button>
                        </ion-buttons>
                    </ion-toolbar>
                </ion-header>
                <ion-content class="fond">
                    <div class="conteneur">
                        <header class="entete">
                            <span class="pastille"><ion-icon :icon="ticketOutline" /> Sans réservation</span>
                            <h1 class="titre">Entrée libre</h1>
                            <p class="aide">Un ticket sera remis au conducteur.</p>
                        </header>
                        <div v-if="placesLibres.length === 0" class="vide">
                            <div class="vide-icone"><ion-icon :icon="gridOutline" /></div>
                            <p class="vide-titre">Aucune place libre</p>
                        </div>
                        <div v-else class="bloc">
                            <ion-select v-model="entree.placeId" label="Place" label-placement="stacked" fill="outline"
                                interface="action-sheet" class="champ">
                                <ion-select-option v-for="p in placesLibres" :key="p.id" :value="p.id">
                                    {{ p.numero }} — {{ p.zone }} — {{ formatTarif(p.tarif_horaire) }} / h
                                </ion-select-option>
                            </ion-select>
                            <ion-input v-model="entree.plaque" label="Plaque" label-placement="stacked" fill="outline"
                                placeholder="1234 TBA" class="champ" />
                            <ion-input v-model="entree.nom" label="Nom (facultatif)" label-placement="stacked" fill="outline"
                                class="champ" />
                            <ion-button expand="block" class="btn-principal"
                                :disabled="enregistrement || !entree.placeId || !entree.plaque.trim()"
                                @click="validerEntreeSansReservation">
                                <ion-spinner v-if="enregistrement" name="crescent" />
                                <span v-else>Valider l'entrée</span>
                            </ion-button>
                        </div>
                    </div>
                </ion-content>
            </ion-modal>

            <ion-modal class="pro page-vehicules" :is-open="ticket !== null" @didDismiss="ticket = null">
                <ion-header class="ion-no-border">
                    <ion-toolbar class="barre">
                        <ion-buttons slot="end">
                            <ion-button @click="ticket = null">Fermer</ion-button>
                        </ion-buttons>
                    </ion-toolbar>
                </ion-header>
                <ion-content class="fond">
                    <div class="conteneur">
                        <TicketEntree v-if="ticket" :code="ticket.qr_token" :plaque="ticket.plaque_vehicule"
                            :place-numero="ticket.place_numero" :heure-entree="ticket.heure_entree_reelle"
                            :regles="ticket.regles_tarif" />
                    </div>
                </ion-content>
            </ion-modal>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonButtons, IonButton, IonContent, IonIcon, IonSpinner, IonModal,
    IonSelect, IonSelectOption, IonInput, toastController
} from '@ionic/vue';
import {
    addOutline, calendarOutline, carSportOutline, chevronForwardOutline, gridOutline, logOutOutline, ticketOutline, timeOutline
} from 'ionicons/icons';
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

function etatPiece(r: Reservation): { texte: string; classe: string } | null {
    if (!r.id_client) return null;
    const statut = kycClients.value[r.id_client];
    if (statut === 'en_attente') return { texte: 'Pièce à vérifier', classe: 'etiquette-alerte' };
    if (statut === 'non_soumis' || statut === 'refuse') return { texte: 'Sans pièce valide', classe: 'etiquette-erreur' };
    return null;
}

function etatArrivee(r: Reservation): { texte: string; classe: string } {
    if (nowTick.value > finFenetreEntree(r)) return { texte: 'Expirée', classe: '' };
    if (nowTick.value > r.date_debut_prevue.toMillis()) return { texte: 'En retard', classe: 'etiquette-erreur' };
    if (nowTick.value >= debutFenetreEntree(r)) return { texte: 'Peut entrer', classe: 'etiquette-ok' };
    return { texte: 'Prévue', classe: 'etiquette-lime' };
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
