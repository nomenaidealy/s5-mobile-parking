<template>
    <ion-page class="pro page-tarifs">
        <ion-content :fullscreen="true" class="fond">
            <div class="conteneur">
                <header class="entete">
                    <div class="entete-haut">
                        <span class="pastille">
                            <ion-icon :icon="pricetagsOutline" />
                            Administration
                        </span>
                        <button class="btn-icone" aria-label="Se déconnecter" @click="seDeconnecter">
                            <ion-icon :icon="logOutOutline" />
                        </button>
                    </div>
                    <h1 class="titre">Types et tarifs</h1>
                    <p class="aide">Vos types de place (étages, zones…) et leurs prix.</p>
                </header>

                <p v-if="!tarifExiste && !tarifLoading" class="message message-alerte">
                    Tarifs par défaut : enregistrez-les pour ouvrir les réservations.
                </p>

                <div class="onglets onglets-defilants">
                    <button class="onglet onglet-ajout" :disabled="action" aria-label="Nouveau type de place" @click="creerType">
                        <ion-icon :icon="addOutline" /> Nouveau
                    </button>
                    <button v-for="zone in nomsZones" :key="zone" :class="['onglet', { actif: zoneChoisie === zone }]"
                        @click="zoneChoisie = zone">
                        {{ zone }} <span class="onglet-compteur">{{ compterPlaces(zone) }}</span>
                    </button>
                </div>

                <div class="vedette">
                    <div class="vedette-actions">
                        <button class="btn-icone btn-icone-clair" aria-label="Renommer ce type" :disabled="action"
                            @click="renommerType">
                            <ion-icon :icon="createOutline" />
                        </button>
                        <button class="btn-icone btn-icone-clair" aria-label="Supprimer ce type" :disabled="action"
                            @click="supprimerType">
                            <ion-icon :icon="trashOutline" />
                        </button>
                    </div>
                    <p class="vedette-etiquette">{{ zoneChoisie }}</p>
                    <p class="vedette-valeur">{{ formatTarif(formulaire.tarif_horaire || 0) }} <span class="unite">/ h</span></p>
                    <p class="vedette-texte">{{ compterPlaces(zoneChoisie) }} place(s) concernée(s)</p>
                </div>

                <div class="bloc">
                    <div class="bloc-entete">
                        <span class="bloc-icone"><ion-icon :icon="cashOutline" /></span>
                        <div>
                            <p class="bloc-titre">Prix</p>
                            <p class="bloc-sous-titre">Appliqué à toutes les places de ce type.</p>
                        </div>
                    </div>
                    <ion-input v-model.number="formulaire.tarif_horaire" type="number" min="1"
                        label="Tarif (Ar / h)" label-placement="stacked" fill="outline" class="champ" />
                    <ion-input v-model.number="formulaire.franchise_minutes" type="number" min="0"
                        label="Minutes offertes" label-placement="stacked" fill="outline" class="champ" />
                    <ion-input v-model.number="formulaire.plafond_journalier_heures" type="number" min="1" max="24"
                        label="Plafond (h / jour)" label-placement="stacked" fill="outline" class="champ" />
                </div>

                <div class="bloc">
                    <div class="bloc-entete">
                        <span class="bloc-icone"><ion-icon :icon="alertCircleOutline" /></span>
                        <div>
                            <p class="bloc-titre">Pénalités</p>
                            <p class="bloc-sous-titre">Dépassement de durée et ticket perdu.</p>
                        </div>
                    </div>
                    <ion-input v-model.number="formulaire.majoration_pourcentage" type="number" min="0"
                        label="Majoration dépassement (%)" label-placement="stacked" fill="outline" class="champ" />
                    <ion-input v-model.number="formulaire.forfait_ticket_perdu" type="number" min="0"
                        label="Forfait ticket perdu (Ar)" label-placement="stacked" fill="outline" class="champ" />
                </div>

                <ion-button expand="block" class="btn-principal" :disabled="enregistrement" @click="enregistrer">
                    <ion-spinner v-if="enregistrement" name="crescent" />
                    <span v-else>Enregistrer</span>
                </ion-button>
                <p class="message message-info">Les réservations en cours gardent leur tarif.</p>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { reactive, ref, watch, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonContent, IonInput, IonButton, IonIcon, IonSpinner, alertController, toastController
} from '@ionic/vue';
import {
    logOutOutline, pricetagsOutline, cashOutline, alertCircleOutline, addOutline, createOutline, trashOutline
} from 'ionicons/icons';
import { formatTarif } from '@/utils/format';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { ParkingPlace, PlaceZone, ReglesTarif } from '@/types/parking';
import { useAuth } from '@/composables/useAuth';
import { useTarification } from '@/composables/useTarification';
import {
    creerTypePlace, enregistrerTarification, renommerTypePlace, supprimerTypePlace
} from '@/services/tarificationService';
import { deconnecterUtilisateur } from '@/services/authService';

const router = useRouter();
const { user } = useAuth();

async function showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await toastController.create({ message, duration: 3000, color });
    await toast.present();
}

const { zones, nomsZones, existe: tarifExiste, loading: tarifLoading } = useTarification();
const zoneChoisie = ref<PlaceZone>('');

// Toujours un type sélectionné, même après une suppression ou un renommage fait ailleurs
watch(
    nomsZones,
    (noms) => {
        if (!noms.includes(zoneChoisie.value)) {
            zoneChoisie.value = noms[0] || '';
        }
    },
    { immediate: true }
);

const formulaire = reactive({
    tarif_horaire: 0,
    franchise_minutes: 0,
    plafond_journalier_heures: 0,
    majoration_pourcentage: 0,
    forfait_ticket_perdu: 0
});

function remplirFormulaire() {
    const regles = zones.value[zoneChoisie.value];
    if (!regles) return;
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

// ===== Types de place =====
const action = ref(false);

async function demanderNom(titre: string, valeur: string): Promise<string | null> {
    const alert = await alertController.create({
        header: titre,
        inputs: [{ name: 'nom', type: 'text', value: valeur, placeholder: '1er étage, Parking B…' }],
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            { text: 'Valider', role: 'confirm' }
        ]
    });
    await alert.present();
    const resultat = await alert.onDidDismiss();
    if (resultat.role !== 'confirm') return null;
    return resultat.data?.values?.nom || '';
}

async function creerType() {
    if (!user.value) return;
    const nom = await demanderNom('Nouveau type de place', '');
    if (nom === null) return;
    action.value = true;
    try {
        const cree = await creerTypePlace(nom, user.value.uid);
        zoneChoisie.value = cree;
        await showToast(`Type « ${cree} » créé. Réglez son tarif puis enregistrez.`, 'success');
    } catch (err: any) {
        await showToast(err.message || 'Impossible de créer le type.', 'danger');
    } finally {
        action.value = false;
    }
}

async function renommerType() {
    if (!user.value || !zoneChoisie.value) return;
    const nom = await demanderNom('Renommer le type', zoneChoisie.value);
    if (nom === null) return;
    action.value = true;
    try {
        const nouveau = await renommerTypePlace(zoneChoisie.value, nom, user.value.uid);
        zoneChoisie.value = nouveau;
        await showToast(`Type renommé en « ${nouveau} ».`, 'success');
    } catch (err: any) {
        await showToast(err.message || 'Impossible de renommer le type.', 'danger');
    } finally {
        action.value = false;
    }
}

async function supprimerType() {
    if (!user.value || !zoneChoisie.value) return;
    const nom = zoneChoisie.value;
    const alert = await alertController.create({
        header: 'Supprimer le type',
        message: `Supprimer « ${nom} » ? Seulement possible si aucune place ne l'utilise.`,
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            { text: 'Supprimer', role: 'confirm' }
        ]
    });
    await alert.present();
    const resultat = await alert.onDidDismiss();
    if (resultat.role !== 'confirm') return;

    action.value = true;
    try {
        await supprimerTypePlace(nom, user.value.uid);
        await showToast(`Type « ${nom} » supprimé.`, 'success');
    } catch (err: any) {
        await showToast(err.message || 'Impossible de supprimer le type.', 'danger');
    } finally {
        action.value = false;
    }
}

async function seDeconnecter() {
    await deconnecterUtilisateur();
    router.replace('/login');
}
</script>
