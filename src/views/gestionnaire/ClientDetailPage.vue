<template>
    <ion-page class="pro page-client">
        <ion-header class="ion-no-border">
            <ion-toolbar class="barre">
                <ion-buttons slot="start">
                    <ion-back-button default-href="/gestionnaire/tabs/clients" text="" />
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="fond">
            <div v-if="loading" class="chargement"><ion-spinner name="crescent" /></div>

            <div v-else-if="client" class="conteneur">
                <header class="entete">
                    <span class="pastille"><ion-icon :icon="personOutline" /> Fiche client</span>
                    <h1 class="titre">{{ client.nom_complet || 'Sans nom' }}</h1>
                    <p class="aide">Inscrit le {{ formatDateTime(client.createdAt) }}</p>
                </header>

                <div class="bloc">
                    <div class="bloc-entete">
                        <span class="bloc-icone"><ion-icon :icon="personOutline" /></span>
                        <div>
                            <p class="bloc-titre">Coordonnées</p>
                        </div>
                    </div>
                    <div class="detail"><span><ion-icon :icon="carOutline" /> Plaque</span><strong>{{ client.plaque_defaut || '—' }}</strong></div>
                    <div class="detail"><span><ion-icon :icon="callOutline" /> Téléphone</span><strong>{{ client.telephone || '—' }}</strong></div>
                    <div class="detail"><span><ion-icon :icon="mailOutline" /> E-mail</span><strong>{{ client.email }}</strong></div>
                </div>

                <div class="bloc">
                    <div class="bloc-entete">
                        <span class="bloc-icone"><ion-icon :icon="documentTextOutline" /></span>
                        <div class="bloc-texte">
                            <p class="bloc-titre">Pièce d'identité</p>
                            <p v-if="client.kyc_decide_par && (client.kyc_statut === 'valide' || client.kyc_statut === 'refuse')" class="bloc-sous-titre">
                                {{ client.kyc_statut === 'valide' ? 'Validée' : 'Refusée' }} par {{ client.kyc_decide_par.nom }},
                                {{ formatDateTime(client.kyc_decide_le) }}
                            </p>
                        </div>
                        <kyc-status-badge :statut="client.kyc_statut" />
                    </div>
                    <img v-if="pieceIdentite" :src="pieceIdentite" alt="Pièce d'identité" class="piece" />
                    <div v-else class="vide">
                        <div class="vide-icone"><ion-icon :icon="documentTextOutline" /></div>
                        <p class="vide-titre">Aucune pièce envoyée</p>
                    </div>
                    <p v-if="client.kyc_statut === 'refuse' && client.kyc_motif_refus" class="message message-erreur">
                        {{ client.kyc_motif_refus }}
                    </p>
                </div>

                <template v-if="pieceIdentite">
                    <ion-button expand="block" class="btn-principal" :disabled="submitting || client.kyc_statut === 'valide'"
                        @click="handleApprove">
                        <ion-icon :icon="checkmarkCircleOutline" slot="start" />
                        Valider la pièce
                    </ion-button>
                    <ion-button expand="block" class="btn-danger" :disabled="submitting" @click="handleReject">
                        <ion-icon :icon="closeCircleOutline" slot="start" />
                        Refuser
                    </ion-button>
                </template>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonIcon,
    IonButton, IonSpinner, alertController, toastController
} from '@ionic/vue';
import {
    carOutline, callOutline, mailOutline, documentTextOutline, checkmarkCircleOutline, closeCircleOutline, personOutline
} from 'ionicons/icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { UserProfile } from '@/types/parking';
import { formatDateTime } from '@/utils/format';
import { approveClientKyc, rejectClientKyc } from '@/services/serviceGestionnaire';
import KycStatusBadge from '@/components/KycStatusBadge.vue';
import { usePieceIdentite } from '@/composables/usePieceIdentite';

const route = useRoute();
const router = useRouter();
const clientUid = route.params.uid as string;

const client = ref<UserProfile | null>(null);
const loading = ref(true);
const submitting = ref(false);

const unsubscribe = onSnapshot(doc(db, 'users', clientUid), (snap) => {
    if (snap.exists()) {
        client.value = { uid: snap.id, ...snap.data() } as UserProfile;
    }
    loading.value = false;
});

onUnmounted(() => unsubscribe());

// Photo stockée à part (kyc_documents/{uid}) ; repli sur l'ancien champ du profil
const { image: pieceIdentite } = usePieceIdentite(clientUid, () => client.value?.kyc_document_base64);

async function showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await toastController.create({
        message,
        duration: 2500,
        color,
        position: 'bottom'
    });
    await toast.present();
}

async function handleApprove() {
    submitting.value = true;
    try {
        await approveClientKyc(clientUid);
        await showToast('Pièce validée.', 'success');
        router.replace('/gestionnaire/tabs/clients');
    } catch (err: any) {
        await showToast(err.message || 'Erreur lors de la validation.', 'danger');
    } finally {
        submitting.value = false;
    }
}

async function handleReject() {
    const alert = await alertController.create({
        header: 'Refuser la pièce',
        message: 'Motif visible par le client :',
        inputs: [
            {
                name: 'motif',
                type: 'textarea',
                placeholder: 'Photo floue, document expiré…'
            }
        ],
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            {
                text: 'Confirmer le refus',
                role: 'destructive',
                handler: async (data) => {
                    submitting.value = true;
                    try {
                        await rejectClientKyc(clientUid, data.motif || '');
                        await showToast('Document refusé.', 'warning');
                        router.replace( '/gestionnaire/tabs/clients');
                    } catch (err: any) {
                        await showToast(err.message || 'Erreur lors du refus.', 'danger');
                    } finally {
                        submitting.value = false;
                    }
                }
            }
        ]
    });
    await alert.present();
}
</script>
