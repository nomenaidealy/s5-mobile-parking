<template>
    <ion-page class="pro page-historique">
        <ion-content :fullscreen="true" class="fond">
            <div class="conteneur">
                <header class="entete">
                    <div class="entete-haut">
                        <span class="pastille">
                            <ion-icon :icon="receiptOutline" />
                            Recette
                        </span>
                        <button class="btn-icone" aria-label="Se déconnecter" @click="seDeconnecter">
                            <ion-icon :icon="logOutOutline" />
                        </button>
                    </div>
                    <h1 class="titre">Historique</h1>
                    <p class="aide">Les sessions terminées et ce qui a été encaissé.</p>
                </header>

                <div class="onglets">
                    <button :class="['onglet', { actif: periode === 'jour' }]" @click="periode = 'jour'">Aujourd'hui</button>
                    <button :class="['onglet', { actif: periode === 'semaine' }]" @click="periode = 'semaine'">7 jours</button>
                    <button :class="['onglet', { actif: periode === 'mois' }]" @click="periode = 'mois'">30 jours</button>
                </div>

                <div v-if="loading" class="chargement"><ion-spinner name="crescent" /></div>

                <template v-else>
                    <div class="vedette">
                        <p class="vedette-etiquette">Recette</p>
                        <p class="vedette-valeur">{{ formatTarif(recette) }}</p>
                        <p v-if="totalMajorations > 0" class="vedette-texte">dont {{ formatTarif(totalMajorations) }} de majorations</p>
                    </div>

                    <section class="chiffres chiffres-2">
                        <div class="chiffre">
                            <span class="chiffre-icone"><ion-icon :icon="carSportOutline" /></span>
                            <p class="chiffre-valeur">{{ sessions.length }}</p>
                            <p class="chiffre-libelle">sessions</p>
                        </div>
                        <div class="chiffre">
                            <span class="chiffre-icone"><ion-icon :icon="ticketOutline" /></span>
                            <p class="chiffre-valeur">{{ nbSansReservation }}</p>
                            <p class="chiffre-libelle">tickets</p>
                        </div>
                    </section>

                    <div class="bloc">
                        <div class="bloc-entete">
                            <span class="bloc-icone"><ion-icon :icon="walletOutline" /></span>
                            <p class="bloc-titre">Paiements</p>
                        </div>
                        <div v-for="ligne in parMode" :key="ligne.mode" class="detail">
                            <span>{{ ligne.libelle }} · {{ ligne.nombre }}</span>
                            <strong>{{ formatTarif(ligne.montant) }}</strong>
                        </div>
                    </div>

                    <div v-if="parGestionnaire.length > 0" class="bloc">
                        <div class="bloc-entete">
                            <span class="bloc-icone"><ion-icon :icon="peopleOutline" /></span>
                            <p class="bloc-titre">Encaissé par</p>
                        </div>
                        <div v-for="ligne in parGestionnaire" :key="ligne.uid" class="detail">
                            <span>{{ ligne.nom }} · {{ ligne.nombre }}</span>
                            <strong>{{ formatTarif(ligne.montant) }}</strong>
                        </div>
                    </div>

                    <h2 class="groupe-titre">Sessions <span class="groupe-nombre">{{ sessions.length }}</span></h2>

                    <div v-if="sessions.length > 0" class="grille">
                        <div v-for="s in sessions" :key="s.id" :class="['ligne', s.ticket_perdu ? 'bord-rouge' : 'bord-gris']">
                            <span class="ligne-carre">{{ s.place_numero }}</span>
                            <div class="ligne-infos">
                                <div class="ligne-haut">
                                    <p class="ligne-titre">{{ s.client_nom }}</p>
                                    <span v-if="s.ticket_perdu" class="etiquette etiquette-erreur">Ticket perdu</span>
                                </div>
                                <p class="ligne-sous">
                                    <span>{{ formatDateTime(s.heure_sortie_reelle) }}</span>
                                    <span v-if="s.mode_paiement">{{ LIBELLES_PAIEMENT[s.mode_paiement] }}</span>
                                    <span v-if="s.encaisse_par">{{ s.encaisse_par.nom }}</span>
                                </p>
                                <div class="ligne-bas">
                                    <span class="plaque">{{ s.plaque_vehicule }}</span>
                                    <span class="ligne-montant">{{ formatTarif(s.montant_total) }}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div v-else class="vide">
                        <div class="vide-icone"><ion-icon :icon="receiptOutline" /></div>
                        <p class="vide-titre">Aucune session</p>
                        <p class="vide-texte">Rien n'a été encaissé sur cette période.</p>
                    </div>
                </template>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import {
    IonPage, IonContent, IonIcon, IonSpinner
} from '@ionic/vue';
import { receiptOutline, logOutOutline, carSportOutline, ticketOutline, walletOutline, peopleOutline } from 'ionicons/icons';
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
