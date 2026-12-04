<template>
    <ion-page class="pro page-equipe">
        <ion-content :fullscreen="true" class="fond">
            <div class="conteneur">
                <header class="entete">
                    <div class="entete-haut">
                        <span class="pastille">
                            <ion-icon :icon="peopleOutline" />
                            Administration
                        </span>
                        <button class="btn-icone" aria-label="Se déconnecter" @click="seDeconnecter">
                            <ion-icon :icon="logOutOutline" />
                        </button>
                    </div>
                    <h1 class="titre">Équipe</h1>
                    <p class="aide">Choisissez le rôle de chaque compte.</p>
                </header>

                <section class="chiffres">
                    <div class="chiffre chiffre-fonce">
                        <span class="chiffre-icone"><ion-icon :icon="shieldCheckmarkOutline" /></span>
                        <p class="chiffre-valeur">{{ compter('admin') }}</p>
                        <p class="chiffre-libelle">admins</p>
                    </div>
                    <div class="chiffre">
                        <span class="chiffre-icone"><ion-icon :icon="briefcaseOutline" /></span>
                        <p class="chiffre-valeur">{{ compter('gestionnaire') }}</p>
                        <p class="chiffre-libelle">gestionnaires</p>
                    </div>
                    <div class="chiffre">
                        <span class="chiffre-icone"><ion-icon :icon="personOutline" /></span>
                        <p class="chiffre-valeur">{{ compter('client') }}</p>
                        <p class="chiffre-libelle">clients</p>
                    </div>
                </section>

                <ion-searchbar v-model="recherche" placeholder="Nom ou e-mail" class="recherche" />

                <div class="grille">
                    <div v-for="u in utilisateursFiltres" :key="u.uid"
                        :class="['ligne', u.role === 'admin' ? 'bord-navy' : u.role === 'gestionnaire' ? 'bord-lime' : 'bord-gris']">
                        <span :class="['ligne-carre', u.role === 'admin' ? 'carre-fonce' : u.role === 'gestionnaire' ? 'carre-lime' : '']">
                            {{ initiales(u.nom_complet || u.email) }}
                        </span>
                        <div class="ligne-infos">
                            <p class="ligne-titre">{{ u.nom_complet || 'Sans nom' }}</p>
                            <p class="ligne-sous">{{ u.email }}</p>
                            <span v-if="u.uid === user?.uid" class="etiquette">Vous</span>
                        </div>
                        <ion-select :key="u.uid + '-' + versionRoles" :value="u.role" interface="popover" class="choix-role"
                            :disabled="u.uid === user?.uid" aria-label="Rôle"
                            @ionChange="demanderChangementRole(u, $event.detail.value)">
                            <ion-select-option value="client">{{ LIBELLES_ROLE.client }}</ion-select-option>
                            <ion-select-option value="gestionnaire">{{ LIBELLES_ROLE.gestionnaire }}</ion-select-option>
                            <ion-select-option value="admin">{{ LIBELLES_ROLE.admin }}</ion-select-option>
                        </ion-select>
                    </div>
                </div>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
    IonPage, IonIcon, IonContent, IonSearchbar, IonSelect, IonSelectOption, alertController, toastController
} from '@ionic/vue';
import { logOutOutline, peopleOutline, shieldCheckmarkOutline, briefcaseOutline, personOutline } from 'ionicons/icons';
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

function compter(role: UserRole): number {
    return utilisateurs.value.filter((u) => u.role === role).length;
}

function initiales(nom: string): string {
    const mots = (nom || '?').trim().split(' ').filter((m) => m.length > 0);
    if (mots.length === 0) return '?';
    if (mots.length === 1) return mots[0].charAt(0).toUpperCase();
    return (mots[0].charAt(0) + mots[mots.length - 1].charAt(0)).toUpperCase();
}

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
