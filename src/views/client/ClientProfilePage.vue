<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Profil</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="seDeconnecter" aria-label="Se déconnecter">
            <ion-icon slot="icon-only" :icon="logOutOutline" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <template v-if="profile">
        <p class="titre-section">{{ profile.email }}</p>

        <form class="carte" @submit.prevent="enregistrerProfil">
          <ion-input v-model="form.nom_complet" label="Nom" label-placement="stacked" fill="outline" class="champ" />
          <ion-input v-model="form.telephone" type="tel" label="Téléphone" label-placement="stacked" fill="outline" class="champ" />
          <ion-input
            v-model="form.plaque_defaut"
            label="Plaque"
            label-placement="stacked"
            fill="outline"
            placeholder="1234 TBA"
            class="champ"
          />
          <ion-button type="submit" expand="block" :disabled="enregistrement || !modifie">
            <ion-spinner v-if="enregistrement" name="crescent" />
            <span v-else>Enregistrer</span>
          </ion-button>
          <ion-text color="danger" v-if="erreurProfil"><p>{{ erreurProfil }}</p></ion-text>
          <ion-text color="success" v-if="infoProfil"><p>{{ infoProfil }}</p></ion-text>
        </form>

        <div class="carte">
          <div class="ligne">
            <span>Pièce d'identité</span>
            <KycStatusBadge :statut="profile.kyc_statut" />
          </div>
          <ion-text color="danger" v-if="profile.kyc_statut === 'refuse' && profile.kyc_motif_refus">
            <p>{{ profile.kyc_motif_refus }}</p>
          </ion-text>
          <img v-if="pieceIdentite" :src="pieceIdentite" alt="Pièce d'identité" class="apercu" />
          <ion-button v-if="profile.kyc_statut !== 'valide'" expand="block" fill="outline" :disabled="envoi" @click="uploadImage">
            {{ pieceIdentite ? "Changer la pièce" : "Ajouter ma pièce" }}
          </ion-button>
          <ion-text color="danger" v-if="erreur"><p>{{ erreur }}</p></ion-text>
          <ion-text color="success" v-if="info"><p>{{ info }}</p></ion-text>
        </div>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonIcon, IonContent, IonButton, IonText, IonInput, IonSpinner,
} from "@ionic/vue";
import { logOutOutline } from "ionicons/icons";
import { useRouter } from "vue-router";
import { useAuth } from "@/composables/useAuth";
import { usePieceIdentite } from "@/composables/usePieceIdentite";
import { deconnecterUtilisateur } from "@/services/authService";
import { choisirEtCompresserImage } from "@/services/imageService";
import { envoyerPieceIdentite, modifierProfil, type ProfilModifiable } from "@/services/clientService";
import KycStatusBadge from "@/components/KycStatusBadge.vue";

const router = useRouter();
const { user, profile } = useAuth();

// ---------- 1. Informations personnelles ----------
const form = reactive<ProfilModifiable>({ nom_complet: "", telephone: "", plaque_defaut: "" });

// Remplir le formulaire avec le profil (au chargement et après chaque enregistrement)
watch(
  profile,
  (p) => {
    if (!p) return;
    form.nom_complet = p.nom_complet ?? "";
    form.telephone = p.telephone ?? "";
    form.plaque_defaut = p.plaque_defaut ?? "";
  },
  { immediate: true }
);

const modifie = computed(
  () =>
    !!profile.value &&
    (form.nom_complet.trim() !== (profile.value.nom_complet ?? "") ||
      form.telephone.trim() !== (profile.value.telephone ?? "") ||
      form.plaque_defaut.trim().toUpperCase() !== (profile.value.plaque_defaut ?? ""))
);

const enregistrement = ref(false);
const erreurProfil = ref("");
const infoProfil = ref("");

async function enregistrerProfil() {
  erreurProfil.value = "";
  infoProfil.value = "";
  if (!user.value) return;

  enregistrement.value = true;
  try {
    await modifierProfil(user.value.uid, { ...form });
    infoProfil.value = "Profil mis à jour.";
  } catch (e) {
    console.error(e);
    erreurProfil.value = e instanceof Error && e.message ? e.message : "Impossible d'enregistrer le profil.";
  } finally {
    enregistrement.value = false;
  }
}

// ---------- 2. Pièce d'identité ----------
const { image: pieceIdentite } = usePieceIdentite(
  computed(() => user.value?.uid),
  () => profile.value?.kyc_document_base64
);

const envoi = ref(false);
const erreur = ref("");
const info = ref("");

async function uploadImage() {
  erreur.value = "";
  info.value = "";
  if (!user.value) return;

  envoi.value = true;
  try {
    const image = await choisirEtCompresserImage();
    if (!image) return;

    await envoyerPieceIdentite(user.value.uid, image);
    info.value = "Pièce envoyée, en attente de vérification.";
  } catch (e) {
    console.error(e);
    erreur.value = "Envoi impossible, réessayez.";
  } finally {
    envoi.value = false;
  }
}

async function seDeconnecter() {
  await deconnecterUtilisateur();
  router.replace("/login");
}
</script>

<style scoped>
.ligne {
  margin-bottom: 8px;
}
.apercu {
  width: 100%;
  border-radius: 8px;
  margin: 8px 0;
}
</style>
