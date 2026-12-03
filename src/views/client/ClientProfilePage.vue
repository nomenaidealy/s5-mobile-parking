<template>
  <ion-page>
    <ion-content class="ion-padding">
      <h2>Mon profil</h2>

      <template v-if="profile">
        <p class="email">{{ profile.email }}</p>

        <!-- Informations modifiables -->
        <form @submit.prevent="enregistrerProfil">
          <ion-input
            v-model="form.nom_complet"
            label="Nom complet"
            label-placement="stacked"
            fill="outline"
            class="champ"
          />
          <ion-input
            v-model="form.telephone"
            type="tel"
            label="Téléphone"
            label-placement="stacked"
            fill="outline"
            class="champ"
          />
          <ion-input
            v-model="form.plaque_defaut"
            label="Plaque d'immatriculation par défaut"
            label-placement="stacked"
            fill="outline"
            placeholder="ex : 1234 TBA"
            class="champ"
          />
          <ion-text color="warning" v-if="!profile.plaque_defaut">
            <p>Renseignez votre plaque pour qu'elle soit pré-remplie lors des réservations.</p>
          </ion-text>
          <ion-button type="submit" expand="block" :disabled="enregistrement || !modifie">
            <ion-spinner v-if="enregistrement" name="crescent" />
            <span v-else>Enregistrer</span>
          </ion-button>
          <ion-text color="danger" v-if="erreurProfil"><p>{{ erreurProfil }}</p></ion-text>
          <ion-text color="success" v-if="infoProfil"><p>{{ infoProfil }}</p></ion-text>
        </form>

        <h3>Pièce d'identité</h3>
        <KycStatusBadge :statut="profile.kyc_statut" />

        <ion-text color="danger" v-if="profile.kyc_statut === 'refuse' && profile.kyc_motif_refus">
          <p>Motif du refus : {{ profile.kyc_motif_refus }}</p>
        </ion-text>

        <img v-if="pieceIdentite" :src="pieceIdentite" alt="Pièce d'identité" class="apercu" />

        <ion-button
          v-if="profile.kyc_statut !== 'valide'"
          expand="block"
          :disabled="envoi"
          @click="uploadImage"
        >
          {{ pieceIdentite ? "Changer ma pièce d'identité" : "Choisir ma pièce d'identité" }}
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
import { computed, reactive, ref, watch } from "vue";
import { IonPage, IonContent, IonButton, IonText, IonInput, IonSpinner } from "@ionic/vue";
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
.email {
  color: var(--ion-color-medium);
  margin-top: 0;
}
.champ {
  margin-bottom: 12px;
}
.apercu {
  width: 100%;
  border-radius: 8px;
  margin: 12px 0;
}
.deconnexion {
  margin-top: 32px;
}
</style>
