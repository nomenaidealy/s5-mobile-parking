<template>
  <ion-page>
    <ion-content :fullscreen="true" class="fond">
      <div class="conteneur">
        <!-- ===== En-tête ===== -->
        <div class="entete">
          <span class="pastille">
            <ion-icon :icon="carSportOutline" />
            Parking intelligent
          </span>

          <h1 class="titre">
            Mobile Park
            <span class="tag">PARK</span>
          </h1>
          <p class="aide">Réservez votre place, présentez votre QR Code, garez-vous.</p>

          <!-- IMAGE : fichier à placer dans public/images/voiture.png -->
          <img src="/images/voiture.png" alt="Voiture" class="image-hero" />
        </div>

        <!-- ===== Carte ===== -->
        <div class="carte">
          <!-- Choix Connexion / Inscription (pilule) -->
          <div class="onglets">
            <button
              type="button"
              :class="['onglet', { actif: mode === 'connexion' }]"
              @click="mode = 'connexion'"
            >
              Connexion
            </button>
            <button
              type="button"
              :class="['onglet', { actif: mode === 'inscription' }]"
              @click="mode = 'inscription'"
            >
              Inscription
            </button>
          </div>

          <form @submit.prevent="soumettre">
            <!-- Champs affichés seulement à l'inscription -->
            <template v-if="mode === 'inscription'">
              <ion-input
                v-model="nomComplet"
                label="Nom complet"
                placeholder="Rakoto Jean"
                label-placement="stacked"
                fill="outline"
                class="champ"
              >
                <ion-icon slot="start" :icon="personOutline" aria-hidden="true" />
              </ion-input>
              <ion-input
                v-model="telephone"
                type="tel"
                label="Téléphone"
                placeholder="034 12 345 67"
                label-placement="stacked"
                fill="outline"
                class="champ"
              >
                <ion-icon slot="start" :icon="callOutline" aria-hidden="true" />
              </ion-input>
              <ion-input
                v-model="plaqueDefaut"
                label="Plaque d'immatriculation"
                placeholder="1234 TBA"
                label-placement="stacked"
                fill="outline"
                class="champ"
              >
                <ion-icon slot="start" :icon="carOutline" aria-hidden="true" />
              </ion-input>
            </template>

            <!-- Champs communs -->
            <ion-input
              v-model="email"
              type="email"
              label="E-mail"
              placeholder="vous@exemple.com"
              label-placement="stacked"
              fill="outline"
              class="champ"
            >
              <ion-icon slot="start" :icon="mailOutline" aria-hidden="true" />
            </ion-input>
            <ion-input
              v-model="motDePasse"
              type="password"
              label="Mot de passe"
              placeholder="••••••••"
              label-placement="stacked"
              fill="outline"
              class="champ"
            >
              <ion-icon slot="start" :icon="lockClosedOutline" aria-hidden="true" />
              <ion-input-password-toggle slot="end" />
            </ion-input>

            <div v-if="mode === 'connexion'" class="lien-droite">
              <button type="button" class="lien" @click="motDePasseOublie">
                Mot de passe oublié ?
              </button>
            </div>

            <ion-text color="danger" v-if="erreur"><p class="message erreur">{{ erreur }}</p></ion-text>
            <ion-text color="success" v-if="info"><p class="message info">{{ info }}</p></ion-text>

            <ion-button type="submit" expand="block" class="btn-principal" :disabled="chargement">
              {{ mode === "connexion" ? "Se connecter" : "Créer mon compte" }}
              <ion-icon slot="end" :icon="arrowForward" />
            </ion-button>
          </form>

          <div class="separateur"><span>ou</span></div>

          <ion-button
            expand="block"
            fill="outline"
            class="btn-google"
            :disabled="chargement"
            @click="avecGoogle"
          >
            <ion-icon slot="start" :icon="logoGoogle" />
            Continuer avec Google
          </ion-button>
        </div>

        <p class="pied">
          {{ mode === "connexion" ? "Pas encore de compte ?" : "Déjà inscrit ?" }}
          <button
            type="button"
            class="lien lien-fort"
            @click="mode = mode === 'connexion' ? 'inscription' : 'connexion'"
          >
            {{ mode === "connexion" ? "Créer un compte" : "Se connecter" }}
          </button>
        </p>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonPage,
  IonContent,
  IonInput,
  IonInputPasswordToggle,
  IonButton,
  IonText,
  IonIcon,
} from "@ionic/vue";
import {
  carSportOutline,
  logoGoogle,
  personOutline,
  callOutline,
  carOutline,
  mailOutline,
  lockClosedOutline,
  arrowForward,
} from "ionicons/icons";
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

<!-- Le CSS de cette page est dans src/theme/client/login.css -->
<style scoped src="@/theme/client/login.css"></style>
