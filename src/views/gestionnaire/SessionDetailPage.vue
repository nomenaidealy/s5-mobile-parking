<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-buttons slot="start">
                    <ion-back-button default-href="/gestionnaire/tabs/vehicules" />
                </ion-buttons>
                <ion-title>Sortie</ion-title>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <div v-if="loading" class="vide">
                <ion-spinner name="crescent" />
            </div>

            <template v-else-if="session">
                <div class="carte">
                    <div class="ligne">
                        <strong class="plaque">{{ session.plaque_vehicule }}</strong>
                        <ion-badge color="primary" class="badge-place">{{ session.place_numero }}</ion-badge>
                    </div>
                    <p class="aide">{{ session.client_nom }} · {{ placeZone }}</p>
                </div>

                <ion-list lines="full" class="carte">
                    <ion-item>
                        <ion-icon :icon="timeOutline" slot="start" color="primary" />
                        <ion-label>
                            <p>Entrée{{ session.entree_validee_par ? ' · ' + session.entree_validee_par.nom : '' }}</p>
                            <h3>{{ formatDateTime(session.heure_entree_reelle) }}</h3>
                        </ion-label>
                    </ion-item>
                    <ion-item>
                        <ion-icon :icon="hourglassOutline" slot="start" color="primary" />
                        <ion-label>
                            <p>Durée<span v-if="session.duree_prevue_heures"> · prévu {{ session.duree_prevue_heures }} h</span></p>
                            <h3>{{ dureeTexte }}</h3>
                        </ion-label>
                    </ion-item>
                    <ion-item>
                        <ion-icon :icon="cashOutline" slot="start" color="primary" />
                        <ion-label>
                            <p>Facturé</p>
                            <h3>{{ detail.heures_facturees }} h × {{ formatTarif(tarifHoraire) }}</h3>
                        </ion-label>
                    </ion-item>
                    <ion-item v-if="detail.majoration > 0">
                        <ion-label color="danger">
                            <p>Dépassement {{ detail.heures_depassement }} h</p>
                            <h3>+ {{ formatTarif(detail.majoration) }}</h3>
                        </ion-label>
                    </ion-item>
                    <ion-item v-if="detail.forfait_ticket_perdu > 0">
                        <ion-label color="danger">
                            <p>Ticket perdu</p>
                            <h3>+ {{ formatTarif(detail.forfait_ticket_perdu) }}</h3>
                        </ion-label>
                    </ion-item>
                </ion-list>

                <div class="carte centre">
                    <p class="titre-section">À encaisser</p>
                    <p class="montant">{{ formatTarif(detail.montant_total) }}</p>
                </div>

                <template v-if="!session.id_client && session.qr_token">
                    <ion-button expand="block" fill="outline" @click="ticketVisible = !ticketVisible">
                        {{ ticketVisible ? 'Masquer le ticket' : 'Voir le ticket' }}
                    </ion-button>
                    <div v-if="ticketVisible" class="champ">
                        <TicketEntree :code="session.qr_token" :plaque="session.plaque_vehicule"
                            :place-numero="session.place_numero" :heure-entree="session.heure_entree_reelle"
                            :regles="regles" />
                    </div>
                </template>

                <ion-button expand="block" :disabled="closing || session.statut !== 'en_cours'" @click="confirmCloseSession">
                    <ion-spinner v-if="closing" name="crescent" slot="start" />
                    <ion-icon v-else :icon="exitOutline" slot="start" />
                    Valider la sortie
                </ion-button>
            </template>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonBadge, IonList, IonItem, IonIcon, IonLabel, IonButton, IonSpinner, alertController,toastController
} from '@ionic/vue';
import { timeOutline, cashOutline, exitOutline, hourglassOutline } from 'ionicons/icons';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { ModePaiement, ParkingPlace, Reservation } from '@/types/parking';
import { formatDateTime, formatDuration, formatTarif } from '@/utils/format';
import { calculerTarif, LIBELLES_PAIEMENT, reglesDeSession } from '@/utils/tarification';
import { useTarification } from '@/composables/useTarification';
import TicketEntree from '@/components/TicketEntree.vue';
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

const { zones } = useTarification();
const ticketVisible = ref(false);

const regles = computed(() => {
    if (!session.value) {
        return null;
    }
    return reglesDeSession(session.value, place.value, zones.value);
});

const tarifHoraire = computed(() => {
    if (!regles.value) {
        return 0;
    }
    return regles.value.tarif_horaire;
});
const placeZone = computed(() => place.value?.zone ?? 'Standard');

const maintenant = ref(Date.now());
const timer = setInterval(() => (maintenant.value = Date.now()), 30000);
onUnmounted(() => clearInterval(timer));

const ticketPerdu = ref(false);
const ticketPresente = route.query.ticket === 'ok';

const estSansReservation = computed(() => !!session.value && !session.value.id_client);

const detail = computed(() => {
    if (!session.value || !session.value.heure_entree_reelle || !regles.value) {
        return { minutes: 0, heures_facturees: 0, heures_depassement: 0, montant_base: 0, majoration: 0, forfait_ticket_perdu: 0, montant_total: 0 };
    }
    const entree = session.value.heure_entree_reelle.toMillis();
    return calculerTarif(entree, maintenant.value, regles.value, session.value.duree_prevue_heures, ticketPerdu.value);
});

const dureeTexte = computed(() => {
    void maintenant.value;
    return formatDuration(session.value?.heure_entree_reelle);
});

async function showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await toastController.create({ message, duration: 3000, color });
    await toast.present();
}

/** Étape 1 : le gestionnaire compare la plaque avec le véhicule qui sort. */
async function confirmerPlaque(): Promise<boolean> {
    const alert = await alertController.create({
        header: 'Vérifier le véhicule',
        subHeader: session.value!.plaque_vehicule,
        message: 'La plaque correspond-elle ?',
        backdropDismiss: false,
        buttons: [
            { text: 'Non', role: 'cancel' },
            { text: 'Oui', role: 'confirm' }
        ]
    });
    await alert.present();
    const resultat = await alert.onDidDismiss();
    return resultat.role === 'confirm';
}

/**
 * Étape 2 (véhicule sans réservation) : le conducteur présente son ticket.
 * Renvoie 'ok', 'perdu', ou null si le gestionnaire abandonne.
 */
async function verifierTicket(): Promise<'ok' | 'perdu' | null> {
    const alert = await alertController.create({
        header: 'Ticket',
        message: 'Saisir le code, ou appliquer le forfait.',
        inputs: [{ name: 'code', type: 'text', placeholder: 'T-XXXXXX' }],
        backdropDismiss: false,
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            { text: 'Ticket perdu', role: 'perdu' },
            { text: 'Vérifier', role: 'confirm' }
        ]
    });
    await alert.present();
    const resultat = await alert.onDidDismiss();

    if (resultat.role === 'perdu') {
        return 'perdu';
    }
    if (resultat.role !== 'confirm') {
        return null;
    }

    const codeSaisi = (resultat.data?.values?.code || '').trim().toUpperCase();
    if (codeSaisi === session.value!.qr_token) {
        return 'ok';
    }
    await showToast('Code du ticket incorrect.', 'danger');
    return null;
}

async function choisirModePaiement(): Promise<ModePaiement | null> {
    const modes: ModePaiement[] = ['especes', 'mobile_money', 'carte'];
    const alert = await alertController.create({
        header: 'Mode de paiement',
        inputs: modes.map((mode, i) => ({
            type: 'radio',
            label: LIBELLES_PAIEMENT[mode],
            value: mode,
            checked: i === 0
        })),
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            { text: 'Continuer', role: 'confirm' }
        ]
    });
    await alert.present();
    const resultat = await alert.onDidDismiss();
    if (resultat.role !== 'confirm') {
        return null;
    }
    return resultat.data.values as ModePaiement;
}

async function confirmCloseSession() {
    if (!session.value) return;
    maintenant.value = Date.now();

    if (!(await confirmerPlaque())) {
        await showToast(`Sortie refusée : plaque ${session.value.plaque_vehicule} attendue.`, 'danger');
        return;
    }

    ticketPerdu.value = false;
    if (estSansReservation.value && !ticketPresente) {
        const ticket = await verifierTicket();
        if (!ticket) return;
        ticketPerdu.value = ticket === 'perdu';
    }

    let mode: ModePaiement = 'especes';
    if (detail.value.montant_total > 0) {
        const choisi = await choisirModePaiement();
        if (!choisi) return;
        mode = choisi;
    }

    let message = `Gratuit. Libérer la place ${session.value.place_numero} ?`;
    if (detail.value.montant_total > 0) {
        message = `Encaisser ${formatTarif(detail.value.montant_total)} (${LIBELLES_PAIEMENT[mode]}) ?`;
    }

    const alert = await alertController.create({
        header: 'Confirmer la sortie',
        message: message,
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            { text: 'Confirmer', role: 'confirm' }
        ]
    });
    await alert.present();
    const resultat = await alert.onDidDismiss();
    if (resultat.role !== 'confirm') return;

    closing.value = true;
    try {
        const final = await closeParkingSession(session.value, mode, ticketPerdu.value);
        await showToast(`Sortie validée · ${formatTarif(final.montant_total)}`, 'success');
        router.replace('/gestionnaire/tabs/vehicules');
    } catch (err: any) {
        await showToast(err.message || 'Erreur lors de la clôture.', 'danger');
    } finally {
        closing.value = false;
    }
}
</script>

<style scoped>
.plaque {
    font-size: 1.3rem;
}
</style>
