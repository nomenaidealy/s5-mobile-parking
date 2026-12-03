<template>
  <ion-page>
    <ion-content class="ion-padding">
      <div class="entete">
        <ion-icon :icon="carSportOutline" class="logo" />
        <h1>Mobile Park</h1>
        <p class="aide">Réservez votre place</p>
      </div>

      <div class="carte">

      <!-- Choix Connexion / Inscription -->
      <ion-segment v-model="mode">
        <ion-segment-button value="connexion">
          <ion-label>Connexion</ion-label>
        </ion-segment-button>
        <ion-segment-button value="inscription">
          <ion-label>Inscription</ion-label>
        </ion-segment-button>
      </ion-segment>

      <form @submit.prevent="soumettre">
        <!-- Champs affichés seulement à l'inscription -->
        <template v-if="mode === 'inscription'">
          <ion-input
            v-model="nomComplet"
            label="Nom complet"
            label-placement="floating"
            fill="outline"
            class="champ"
          />
          <ion-input
            v-model="telephone"
            type="tel"
            label="Téléphone"
            label-placement="floating"
            fill="outline"
            class="champ"
          />
          <ion-input
            v-model="plaqueDefaut"
            label="Plaque (ex : 1234 TBA)"
            label-placement="floating"
            fill="outline"
            class="champ"
          />
        </template>

        <!-- Champs communs -->
        <ion-input
          v-model="email"
          type="email"
          label="E-mail"
          label-placement="floating"
          fill="outline"
          class="champ"
        />
        <ion-input
          v-model="motDePasse"
          type="password"
          label="Mot de passe"
          label-placement="floating"
          fill="outline"
          class="champ"
        >
          <ion-input-password-toggle slot="end" />
        </ion-input>

        <ion-button
          v-if="mode === 'connexion'"
          fill="clear"
          size="small"
          @click="motDePasseOublie"
        >
          Mot de passe oublié ?
        </ion-button>

        <ion-text color="danger" v-if="erreur"><p>{{ erreur }}</p></ion-text>
        <ion-text color="success" v-if="info"><p>{{ info }}</p></ion-text>

        <ion-button type="submit" expand="block" :disabled="chargement">
          {{ mode === "connexion" ? "Se connecter" : "Créer mon compte" }}
        </ion-button>
      </form>

      <p class="separateur">ou</p>
      <ion-button expand="block" fill="outline" :disabled="chargement" @click="avecGoogle">
        <ion-icon slot="start" :icon="logoGoogle" />
        Continuer avec Google
      </ion-button>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonPage,
  IonContent,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonInput,
  IonInputPasswordToggle,
  IonButton,
  IonText,
  IonIcon,
} from "@ionic/vue";
import { carSportOutline, logoGoogle } from "ionicons/icons";
import { ref } from "vue";
import { useRouter } from "vue-router";
import { FirebaseError } from "firebase/app";
import {
  inscrireUtilisateur,
  connecterUtilisateur,
  reinitialiserMotDePasse,
  loginGoogle,
  messageErreur,
} from "@/services/authService";

const router = useRouter();

const mode = ref<"connexion" | "inscription">("connexion");
const email = ref("");
const motDePasse = ref("");
const nomComplet = ref("");
const telephone = ref("");
const plaqueDefaut = ref("");
const erreur = ref("");
const info = ref("");
const chargement = ref(false);

// Transforme n'importe quelle erreur en message lisible
function afficherErreur(e: unknown) {
  console.error(e);
  erreur.value =
    e instanceof FirebaseError ? messageErreur(e.code) : "Une erreur est survenue. Réessaie.";
}

async function soumettre() {
  erreur.value = "";
  info.value = "";

  // Petite vérification avant d'appeler Firebase
  if (mode.value === "inscription" && (!nomComplet.value.trim() || !plaqueDefaut.value.trim())) {
    erreur.value = "Le nom complet et la plaque d'immatriculation sont obligatoires.";
    return;
  }

  chargement.value = true;
  try {
    if (mode.value === "connexion") {
      await connecterUtilisateur(email.value, motDePasse.value);
      // Le guard du routeur lira le rôle et enverra vers /client ou /gestionnaire
      router.replace("/client");
    } else {
      // Ordre des paramètres = celui de authService
      await inscrireUtilisateur(
        email.value,
        motDePasse.value,
        nomComplet.value.trim(),
        plaqueDefaut.value,
        telephone.value.trim()
      );
      // Une inscription crée toujours un client
      router.replace("/client");
    }
  } catch (e) {
    afficherErreur(e);
  } finally {
    chargement.value = false;
  }
}

async function avecGoogle() {
  erreur.value = "";
  info.value = "";
  chargement.value = true;
  try {
    await loginGoogle();
    router.replace("/client");
  } catch (e) {
    afficherErreur(e);
  } finally {
    chargement.value = false;
  }
}

async function motDePasseOublie() {
  erreur.value = "";
  info.value = "";
  if (!email.value) {
    erreur.value = "Entre ton adresse e-mail pour réinitialiser le mot de passe.";
    return;
  }
  try {
    await reinitialiserMotDePasse(email.value);
    info.value = "Un e-mail de réinitialisation a été envoyé.";
  } catch (e) {
    afficherErreur(e);
  }
}
</script>

<style scoped>
.entete {
  text-align: center;
  margin: 40px 0 20px;
}
.entete h1 {
  margin: 4px 0 0;
  font-weight: 700;
  color: var(--ion-color-primary);
}
.logo {
  font-size: 56px;
  color: var(--ion-color-primary);
}
ion-segment {
  margin-bottom: 8px;
}
.champ {
  margin-top: 12px;
}
.separateur {
  text-align: center;
  color: var(--ion-color-medium);
  margin: 16px 0 8px;
}
</style>