<template>
    <ion-page class="pro page-sortie">
        <ion-header class="ion-no-border">
            <ion-toolbar class="barre">
                <ion-buttons slot="start">
                    <ion-back-button default-href="/gestionnaire/tabs/vehicules" text="" />
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="fond">
            <div v-if="loading" class="chargement"><ion-spinner name="crescent" /></div>

            <div v-else-if="session" class="conteneur">
                <header class="entete">
                    <span class="pastille"><ion-icon :icon="exitOutline" /> Sortie du véhicule</span>
                    <h1 class="titre">Place {{ session.place_numero }}</h1>
                    <p class="aide">{{ session.client_nom }} · {{ placeZone }}</p>
                </header>

                <div class="vedette">
                    <p class="vedette-etiquette">À encaisser</p>
                    <p class="vedette-valeur">{{ formatTarif(detail.montant_total) }}</p>
                    <p class="vedette-texte">
                        <span class="plaque-claire">{{ session.plaque_vehicule }}</span>
                        · {{ dureeTexte }}<span v-if="session.duree_prevue_heures"> (prévu {{ session.duree_prevue_heures }} h)</span>
                    </p>
                </div>

                <div class="bloc">
                    <div class="bloc-entete">
                        <span class="bloc-icone"><ion-icon :icon="cashOutline" /></span>
                        <div>
                            <p class="bloc-titre">Détail</p>
                            <p class="bloc-sous-titre">{{ formatTarif(tarifHoraire) }} / h</p>
                        </div>
                    </div>
                    <div class="detail">
                        <span>Entrée{{ session.entree_validee_par ? ' · ' + session.entree_validee_par.nom : '' }}</span>
                        <strong>{{ formatDateTime(session.heure_entree_reelle) }}</strong>
                    </div>
                    <div class="detail">
                        <span>{{ detail.heures_facturees }} h facturée(s)</span>
                        <strong>{{ formatTarif(detail.montant_base) }}</strong>
                    </div>
                    <div v-if="detail.majoration > 0" class="detail detail-alerte">
                        <span>Dépassement {{ detail.heures_depassement }} h</span>
                        <strong>+ {{ formatTarif(detail.majoration) }}</strong>
                    </div>
                    <div v-if="detail.forfait_ticket_perdu > 0" class="detail detail-alerte">
                        <span>Ticket perdu</span>
                        <strong>+ {{ formatTarif(detail.forfait_ticket_perdu) }}</strong>
                    </div>
                </div>

                <template v-if="!session.id_client && session.qr_token">
                    <ion-button expand="block" class="btn-secondaire" @click="ticketVisible = !ticketVisible">
                        <ion-icon :icon="ticketOutline" slot="start" />
                        {{ ticketVisible ? 'Masquer le ticket' : 'Voir le ticket' }}
                    </ion-button>
                    <div v-if="ticketVisible" class="ticket-zone">
                        <TicketEntree :code="session.qr_token" :plaque="session.plaque_vehicule"
                            :place-numero="session.place_numero" :heure-entree="session.heure_entree_reelle"
                            :regles="regles" />
                    </div>
                </template>

                <ion-button expand="block" class="btn-principal" :disabled="closing || session.statut !== 'en_cours'"
                    @click="confirmCloseSession">
                    <ion-spinner v-if="closing" name="crescent" slot="start" />
                    <ion-icon v-else :icon="exitOutline" slot="start" />
                    Valider la sortie
                </ion-button>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonIcon, IonButton, IonSpinner, alertController, toastController
} from '@ionic/vue';
import { cashOutline, exitOutline, ticketOutline } from 'ionicons/icons';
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
