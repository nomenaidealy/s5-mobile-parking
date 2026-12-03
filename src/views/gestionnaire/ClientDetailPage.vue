<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-buttons slot="start">
                    <ion-back-button default-href="/gestionnaire/tabs/clients" />
                </ion-buttons>
                <ion-title>Contrôle Identité (KYC)</ion-title>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <div v-if="loading" class="ion-text-center ion-padding">
                <ion-spinner name="crescent" />
            </div>

            <template v-else-if="client">
                <ion-card>
                    <ion-card-header>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <ion-card-title>{{ client.nom_complet }}</ion-card-title>
                            <kyc-status-badge :statut="client.kyc_statut" />
                        </div>
                        <ion-card-subtitle>Inscrit le {{ formatDateTime(client.createdAt) }}</ion-card-subtitle>
                    </ion-card-header>

                    <ion-card-content>
                        <ion-list lines="none">
                            <ion-item>
                                <ion-icon :icon="carOutline" slot="start" color="primary" />
                                <ion-label>
                                    <p>Plaque par défaut</p>
                                    <h3><strong>{{ client.plaque_defaut || 'Non renseignée' }}</strong></h3>
                                </ion-label>
                            </ion-item>
                            <ion-item>
                                <ion-icon :icon="callOutline" slot="start" color="primary" />
                                <ion-label>
                                    <p>Téléphone</p>
                                    <h3>{{ client.telephone || '—' }}</h3>
                                </ion-label>
                            </ion-item>
                            <ion-item>
                                <ion-icon :icon="mailOutline" slot="start" color="primary" />
                                <ion-label>
                                    <p>Email</p>
                                    <h3>{{ client.email }}</h3>
                                </ion-label>
                            </ion-item>
                        </ion-list>

                        <div v-if="client.kyc_statut === 'refuse' && client.kyc_motif_refus"
                            style="background: #fee2e2; color: #991b1b; padding: 10px 12px; border-radius: 8px; margin-top: 8px;">
                            <strong>Motif du refus :</strong> {{ client.kyc_motif_refus }}
                        </div>
                    </ion-card-content>
                </ion-card>

                <ion-card>
                    <ion-card-header>
                        <ion-card-title style="font-size: 1.05rem;">Pièce d'identité / Permis de
                            conduire</ion-card-title>
                    </ion-card-header>
                    <ion-card-content>
                        <div v-if="pieceIdentite" class="ion-text-center">
                            <img :src="pieceIdentite" alt="Justificatif d'identité"
                                style="width: 100%; max-height: 360px; object-fit: contain; border-radius: 8px; border: 1px solid #cbd5e1;" />
                        </div>
                        <div v-else class="ion-text-center ion-padding" style="color: var(--ion-color-medium);">
                            <ion-icon :icon="documentTextOutline" style="font-size: 42px;" />
                            <p>Aucun justificatif soumis par ce client.</p>
                        </div>
                    </ion-card-content>
                </ion-card>

                <div v-if="pieceIdentite" class="ion-padding-horizontal" style="margin-top: 16px;">
                    <ion-button expand="block" color="success" :disabled="submitting || client.kyc_statut === 'valide'"
                        @click="handleApprove">
                        <ion-icon :icon="checkmarkCircleOutline" slot="start" />
                        Approuver l'identité
                    </ion-button>

                    <ion-button expand="block" color="danger" fill="outline" class="ion-margin-top"
                        :disabled="submitting" @click="handleReject">
                        <ion-icon :icon="closeCircleOutline" slot="start" />
                        Refuser le document
                    </ion-button>
                </div>
            </template>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonCard,
    IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent, IonList, IonItem, IonIcon,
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
        await showToast('Identité du client validée avec succès.', 'success');
        router.replace('/gestionnaire/tabs/clients');
    } catch (err: any) {
        await showToast(err.message || 'Erreur lors de la validation.', 'danger');
    } finally {
        submitting.value = false;
    }
}

async function handleReject() {
    const alert = await alertController.create({
        header: 'Refuser la pièce d’identité',
        message: 'Indiquez le motif du refus visible par le client :',
        inputs: [
            {
                name: 'motif',
                type: 'textarea',
                placeholder: 'Ex: Photo floue, document expiré, nom illisible...'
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