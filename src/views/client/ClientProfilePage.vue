<template>
  <ion-page>
    <ion-content class="ion-padding">
      <h2>Mon profil</h2>

      <template v-if="profile">
        <p>{{ profile.nom_complet }} — {{ profile.email }}</p>
        <p>Plaque : {{ profile.plaque_defaut || "non renseignée" }}</p>

        <h3>Pièce d'identité</h3>
        <KycStatusBadge :statut="profile.kyc_statut" />

     
        <ion-text color="danger" v-if="profile.kyc_statut === 'refuse' && profile.kyc_motif_refus">
          <p>Motif du refus : {{ profile.kyc_motif_refus }}</p>
        </ion-text>


        <img
          v-if="profile.kyc_document_base64"
          :src="profile.kyc_document_base64"
          alt="Pièce d'identité"
          class="apercu"
        />

    
        <ion-button
          v-if="profile.kyc_statut !== 'valide'"
          expand="block"
          :disabled="envoi"
          @click="uploadImage"
        >
          {{ profile.kyc_document_base64 ? "Changer ma pièce d'identité" : "Choisir ma pièce d'identité" }}
        </ion-button>

        <ion-text color="danger" v-if="erreur"><p>{{ erreur }}</p></ion-text>
        <ion-text color="success" v-if="info"><p>{{ info }}</p></ion-text>
      </template>

      <ion-button expand="block" color="danger" fill="outline" class="deconnexion" @click="seDeconnecter">
        Déconnexion
      </ion-button>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { IonPage, IonContent, IonButton, IonText } from "@ionic/vue";
import { useRouter } from "vue-router";
import { useAuth } from "@/composables/useAuth";
import { deconnecterUtilisateur } from "@/services/authService";
import { choisirEtCompresserImage } from "@/services/imageService";
import { envoyerPieceIdentite } from "@/services/clientService";
import KycStatusBadge from "@/components/KycStatusBadge.vue";

const router = useRouter();
const { user, profile } = useAuth();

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
    info.value = "Pièce envoyée. En attente de vérification par le gestionnaire.";
  } catch (e) {
    console.error(e);
    erreur.value = "Impossible d'envoyer la pièce d'identité. Réessaie.";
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
.apercu {
  width: 100%;
  border-radius: 8px;
  margin: 12px 0;
}
.deconnexion {
  margin-top: 32px;
}
</style>