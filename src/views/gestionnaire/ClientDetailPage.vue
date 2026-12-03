<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-buttons slot="start">
                    <ion-back-button default-href="/gestionnaire/tabs/clients" />
                </ion-buttons>
                <ion-title>Client</ion-title>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <div v-if="loading" class="vide">
                <ion-spinner name="crescent" />
            </div>

            <template v-else-if="client">
                <div class="carte">
                    <div class="ligne">
                        <strong>{{ client.nom_complet }}</strong>
                        <kyc-status-badge :statut="client.kyc_statut" />
                    </div>
                    <p class="aide">Inscrit le {{ formatDateTime(client.createdAt) }}</p>
                </div>

                <ion-list lines="full" class="carte">
                    <ion-item>
                        <ion-icon :icon="carOutline" slot="start" color="primary" />
                        <ion-label>{{ client.plaque_defaut || '—' }}</ion-label>
                    </ion-item>
                    <ion-item>
                        <ion-icon :icon="callOutline" slot="start" color="primary" />
                        <ion-label>{{ client.telephone || '—' }}</ion-label>
                    </ion-item>
                    <ion-item>
                        <ion-icon :icon="mailOutline" slot="start" color="primary" />
                        <ion-label>{{ client.email }}</ion-label>
                    </ion-item>
                </ion-list>

                <div class="carte">
                    <p class="titre-section">Pièce d'identité</p>
                    <img v-if="pieceIdentite" :src="pieceIdentite" alt="Pièce d'identité" class="piece" />
                    <div v-else class="vide">
                        <ion-icon :icon="documentTextOutline" />
                        <p>Aucune pièce envoyée.</p>
                    </div>
                    <ion-text v-if="client.kyc_statut === 'refuse' && client.kyc_motif_refus" color="danger">
                        <p>Refus : {{ client.kyc_motif_refus }}</p>
                    </ion-text>
                    <p v-if="client.kyc_decide_par && (client.kyc_statut === 'valide' || client.kyc_statut === 'refuse')" class="aide">
                        {{ client.kyc_statut === 'valide' ? 'Validée' : 'Refusée' }} par {{ client.kyc_decide_par.nom }},
                        {{ formatDateTime(client.kyc_decide_le) }}
                    </p>
                </div>

                <template v-if="pieceIdentite">
                    <ion-button expand="block" color="success" :disabled="submitting || client.kyc_statut === 'valide'"
                        @click="handleApprove">
                        <ion-icon :icon="checkmarkCircleOutline" slot="start" />
                        Valider
                    </ion-button>
                    <ion-button expand="block" color="danger" fill="outline" :disabled="submitting" @click="handleReject">
                        <ion-icon :icon="closeCircleOutline" slot="start" />
                        Refuser
                    </ion-button>
                </template>
            </template>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonText,
    IonList, IonItem, IonIcon,
    IonLabel, IonButton, IonSpinner, alertController, toastController
} from '@ionic/vue';
import {
    carOutline, callOutline, mailOutline, documentTextOutline, checkmarkCircleOutline, closeCircleOutline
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

<style scoped>
.piece {
    width: 100%;
    max-height: 360px;
    object-fit: contain;
    border-radius: 8px;
}
</style>
