<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Tarifs</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="seDeconnecter" aria-label="Se déconnecter">
                        <ion-icon slot="icon-only" :icon="logOutOutline" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <ion-text v-if="!tarifExiste && !tarifLoading" color="warning">
                <p>Tarifs par défaut : enregistrez-les pour ouvrir les réservations.</p>
            </ion-text>

            <div class="carte">
                <ion-select v-model="zoneChoisie" label="Type d'espace" label-placement="stacked" fill="outline"
                    interface="popover" class="champ">
                    <ion-select-option v-for="zone in ZONES" :key="zone" :value="zone">
                        {{ zone }} ({{ compterPlaces(zone) }} place(s))
                    </ion-select-option>
                </ion-select>

                <ion-input v-model.number="formulaire.tarif_horaire" type="number" min="1"
                    label="Tarif (Ar / h)" label-placement="stacked" fill="outline" class="champ" />
                <ion-input v-model.number="formulaire.franchise_minutes" type="number" min="0"
                    label="Minutes offertes" label-placement="stacked" fill="outline" class="champ" />
                <ion-input v-model.number="formulaire.plafond_journalier_heures" type="number" min="1" max="24"
                    label="Plafond (h / jour)" label-placement="stacked" fill="outline" class="champ" />
                <ion-input v-model.number="formulaire.majoration_pourcentage" type="number" min="0"
                    label="Majoration dépassement (%)" label-placement="stacked" fill="outline" class="champ" />
                <ion-input v-model.number="formulaire.forfait_ticket_perdu" type="number" min="0"
                    label="Forfait ticket perdu (Ar)" label-placement="stacked" fill="outline" class="champ" />
            </div>

            <ion-button expand="block" :disabled="enregistrement" @click="enregistrer">
                <ion-spinner v-if="enregistrement" name="crescent" />
                <span v-else>Enregistrer</span>
            </ion-button>
            <p class="aide">Les réservations en cours gardent leur tarif.</p>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { reactive, ref, watch, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonContent, IonInput, IonButton, IonIcon, IonSpinner,
    IonText, IonSelect, IonSelectOption, toastController
} from '@ionic/vue';
import { logOutOutline } from 'ionicons/icons';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { PLACE_ZONES, type ParkingPlace, type PlaceZone, type ReglesTarif } from '@/types/parking';
import { useAuth } from '@/composables/useAuth';
import { useTarification } from '@/composables/useTarification';
import { enregistrerTarification } from '@/services/tarificationService';
import { deconnecterUtilisateur } from '@/services/authService';

const ZONES = PLACE_ZONES;

const router = useRouter();
const { user } = useAuth();

async function showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await toastController.create({ message, duration: 3000, color });
    await toast.present();
}

const { zones, existe: tarifExiste, loading: tarifLoading } = useTarification();
const zoneChoisie = ref<PlaceZone>('Sous-sol');

const formulaire = reactive({
    tarif_horaire: 0,
    franchise_minutes: 0,
    plafond_journalier_heures: 0,
    majoration_pourcentage: 0,
    forfait_ticket_perdu: 0
});

function remplirFormulaire() {
    const regles = zones.value[zoneChoisie.value];
    formulaire.tarif_horaire = regles.tarif_horaire;
    formulaire.franchise_minutes = regles.franchise_minutes;
    formulaire.plafond_journalier_heures = regles.plafond_journalier_heures;
    formulaire.majoration_pourcentage = Math.round(regles.taux_majoration_depassement * 100);
    formulaire.forfait_ticket_perdu = regles.forfait_ticket_perdu;
}

watch([zones, zoneChoisie], remplirFormulaire, { immediate: true });

const places = ref<ParkingPlace[]>([]);
const unsubPlaces = onSnapshot(collection(db, 'places'), (snap) => {
    places.value = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as ParkingPlace[];
});

onUnmounted(() => unsubPlaces());

function compterPlaces(zone: PlaceZone): number {
    return places.value.filter((p) => p.zone === zone).length;
}

const enregistrement = ref(false);

async function enregistrer() {
    if (!user.value) return;

    const nouvellesRegles = { ...zones.value } as Record<PlaceZone, ReglesTarif>;
    nouvellesRegles[zoneChoisie.value] = {
        tarif_horaire: formulaire.tarif_horaire,
        franchise_minutes: formulaire.franchise_minutes,
        plafond_journalier_heures: formulaire.plafond_journalier_heures,
        taux_majoration_depassement: Number(formulaire.majoration_pourcentage) / 100,
        forfait_ticket_perdu: formulaire.forfait_ticket_perdu
    };

    enregistrement.value = true;
    try {
        const placesModifiees = await enregistrerTarification(nouvellesRegles, user.value.uid);
        await showToast(`${zoneChoisie.value} : tarification enregistrée (${placesModifiees} place(s) mise(s) à jour).`, 'success');
    } catch (err: any) {
        await showToast(err.message || "Impossible d'enregistrer la tarification.", 'danger');
    } finally {
        enregistrement.value = false;
    }
}

async function seDeconnecter() {
    await deconnecterUtilisateur();
    router.replace('/login');
}
</script>
