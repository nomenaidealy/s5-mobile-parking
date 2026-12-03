<template>
    <ion-page>
        <ion-header>
            <ion-toolbar color="primary">
                <ion-title>Équipe</ion-title>
                <ion-buttons slot="end">
                    <ion-button @click="seDeconnecter" aria-label="Se déconnecter">
                        <ion-icon slot="icon-only" :icon="logOutOutline" />
                    </ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <ion-searchbar v-model="recherche" placeholder="Nom ou e-mail" />
            <ion-list lines="full" class="carte">
                <ion-item v-for="u in utilisateursFiltres" :key="u.uid">
                    <ion-label>
                        <h2>{{ u.nom_complet || 'Sans nom' }}</h2>
                        <p>{{ u.email }}</p>
                    </ion-label>
                    <ion-select :key="u.uid + '-' + versionRoles" slot="end" :value="u.role" interface="popover"
                        :disabled="u.uid === user?.uid" aria-label="Rôle"
                        @ionChange="demanderChangementRole(u, $event.detail.value)">
                        <ion-select-option value="client">{{ LIBELLES_ROLE.client }}</ion-select-option>
                        <ion-select-option value="gestionnaire">{{ LIBELLES_ROLE.gestionnaire }}</ion-select-option>
                        <ion-select-option value="admin">{{ LIBELLES_ROLE.admin }}</ion-select-option>
                    </ion-select>
                </ion-item>
            </ion-list>
            <p class="aide">Votre propre rôle n'est pas modifiable.</p>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent, IonSearchbar,
    IonList, IonItem, IonLabel, IonSelect, IonSelectOption, alertController, toastController
} from '@ionic/vue';
import { logOutOutline } from 'ionicons/icons';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { UserProfile, UserRole } from '@/types/parking';
import { useAuth } from '@/composables/useAuth';
import { changerRole, LIBELLES_ROLE } from '@/services/adminService';
import { deconnecterUtilisateur } from '@/services/authService';

const router = useRouter();
const { user } = useAuth();

async function showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await toastController.create({ message, duration: 3000, color });
    await toast.present();
}

const utilisateurs = ref<UserProfile[]>([]);
const recherche = ref('');
const versionRoles = ref(0);

const ORDRE_ROLES: Record<UserRole, number> = { admin: 0, gestionnaire: 1, client: 2 };

const unsubUsers = onSnapshot(
    collection(db, 'users'),
    (snap) => {
        const liste = snap.docs.map((d) => ({ ...d.data(), uid: d.id })) as UserProfile[];
        liste.sort((a, b) => {
            if (a.role !== b.role) {
                return ORDRE_ROLES[a.role] - ORDRE_ROLES[b.role];
            }
            return (a.nom_complet || '').localeCompare(b.nom_complet || '');
        });
        utilisateurs.value = liste;
    },
    (error) => {
        console.error('Erreur lecture utilisateurs : ', error);
    }
);

onUnmounted(() => unsubUsers());

const utilisateursFiltres = computed(() => {
    const term = recherche.value.trim().toLowerCase();
    if (!term) {
        return utilisateurs.value;
    }
    return utilisateurs.value.filter((u) =>
        u.nom_complet?.toLowerCase().includes(term) ||
        u.email?.toLowerCase().includes(term)
    );
});

async function demanderChangementRole(u: UserProfile, nouveauRole: UserRole) {
    if (nouveauRole === u.role) return;

    const alert = await alertController.create({
        header: 'Rôle',
        message: `${u.nom_complet || u.email} : ${LIBELLES_ROLE[u.role]} → ${LIBELLES_ROLE[nouveauRole]} ?`,
        buttons: [
            { text: 'Annuler', role: 'cancel' },
            { text: 'Confirmer', role: 'confirm' }
        ]
    });
    await alert.present();

    const resultat = await alert.onDidDismiss();
    if (resultat.role !== 'confirm') {
        versionRoles.value++;
        return;
    }

    try {
        await changerRole(u.uid, nouveauRole);
        await showToast('Rôle mis à jour.', 'success');
    } catch (err: any) {
        versionRoles.value++;
        await showToast(err.message || 'Impossible de changer le rôle.', 'danger');
    }
}

async function seDeconnecter() {
    await deconnecterUtilisateur();
    router.replace('/login');
}
</script>
