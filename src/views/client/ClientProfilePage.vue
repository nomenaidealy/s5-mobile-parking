<template>
  <ion-page>
    <ion-content :fullscreen="true" class="fond">
      <div class="conteneur">
        <template v-if="profile">
          <!-- ===================== EN-TÊTE ===================== -->
          <header class="entete">
            <span class="pastille">
              <ion-icon :icon="personOutline" />
              Mon profil
            </span>
            <button type="button" class="btn-icone" aria-label="Se déconnecter" @click="seDeconnecter">
              <ion-icon :icon="logOutOutline" />
            </button>
          </header>

          <div class="grille">
            <!-- ===================== CARTE IDENTITÉ ===================== -->
            <section class="carte-profil">
              <div class="avatar">{{ initiales }}</div>
              <h1 class="nom">{{ profile.nom_complet || "Sans nom" }}</h1>
              <p class="email">
                <ion-icon :icon="mailOutline" />
                {{ profile.email }}
              </p>

              <div class="profil-infos">
                <KycStatusBadge :statut="profile.kyc_statut" />
                <span v-if="membreDepuis" class="membre">
                  <ion-icon :icon="calendarOutline" />
                  Membre depuis {{ membreDepuis }}
                </span>
              </div>

              <div class="plaque-grande">
                <span class="plaque-bande">MG</span>
                <span class="plaque-texte">{{ profile.plaque_defaut || "— — —" }}</span>
              </div>
            </section>

            <div class="colonne">
              <!-- ===================== INFORMATIONS ===================== -->
              <form class="bloc" @submit.prevent="enregistrerProfil">
                <div class="bloc-entete">
                  <span class="bloc-icone"><ion-icon :icon="personOutline" /></span>
                  <div>
                    <h2 class="bloc-titre">Informations personnelles</h2>
                    <p class="bloc-sous-titre">Utilisées pour vos réservations.</p>
                  </div>
                </div>

                <ion-input
                  v-model="form.nom_complet"
                  label="Nom complet"
                  label-placement="stacked"
                  fill="outline"
                  class="champ"
                >
                  <ion-icon slot="start" :icon="personOutline" aria-hidden="true" />
                </ion-input>
                <ion-input
                  v-model="form.telephone"
                  type="tel"
                  label="Téléphone"
                  label-placement="stacked"
                  fill="outline"
                  placeholder="034 12 345 67"
                  class="champ"
                >
                  <ion-icon slot="start" :icon="callOutline" aria-hidden="true" />
                </ion-input>
                <ion-input
                  v-model="form.plaque_defaut"
                  label="Plaque par défaut"
                  label-placement="stacked"
                  fill="outline"
                  placeholder="1234 TBA"
                  class="champ"
                >
                  <ion-icon slot="start" :icon="carOutline" aria-hidden="true" />
                </ion-input>

                <div class="apercu-plaque">
                  <span class="plaque-bande">MG</span>
                  <span class="plaque-texte">{{ plaqueAffichee }}</span>
                </div>

                <p v-if="erreurProfil" class="message message-erreur">{{ erreurProfil }}</p>
                <p v-if="infoProfil" class="message message-ok">{{ infoProfil }}</p>

                <ion-button
                  type="submit"
                  expand="block"
                  class="btn-principal"
                  :disabled="enregistrement || !modifie"
                >
                  <ion-spinner v-if="enregistrement" name="crescent" />
                  <template v-else>
                    <ion-icon slot="start" :icon="saveOutline" />
                    {{ modifie ? "Enregistrer les modifications" : "Aucune modification" }}
                  </template>
                </ion-button>
              </form>

              <!-- ===================== PIÈCE D'IDENTITÉ ===================== -->
              <section :class="['bloc', { 'bloc-a-faire': profile.kyc_statut === 'non_soumis' || profile.kyc_statut === 'refuse' }]">
                <div class="bloc-entete">
                  <span class="bloc-icone"><ion-icon :icon="idCardOutline" /></span>
                  <div class="bloc-entete-texte">
                    <h2 class="bloc-titre">Pièce d'identité</h2>
                    <p class="bloc-sous-titre">CIN ou permis de conduire</p>
                  </div>
                  <KycStatusBadge :statut="profile.kyc_statut" />
                </div>

                <!-- Étapes de vérification -->
                <div class="etapes">
                  <div :class="['etape', { faite: etapeKyc >= 1 }]">
                    <span class="etape-rond">
                      <ion-icon v-if="etapeKyc >= 1" :icon="checkmark" /><span v-else>1</span>
                    </span>
                    <span>Envoyée</span>
                  </div>
                  <span :class="['etape-trait', { fait: etapeKyc >= 2 }]" />
                  <div :class="['etape', { faite: etapeKyc >= 2, actuelle: etapeKyc === 2 }]">
                    <span class="etape-rond">
                      <ion-icon v-if="etapeKyc >= 3" :icon="checkmark" /><span v-else>2</span>
                    </span>
                    <span>Vérification</span>
                  </div>
                  <span :class="['etape-trait', { fait: etapeKyc >= 3 }]" />
                  <div :class="['etape', { faite: etapeKyc >= 3 }]">
                    <span class="etape-rond">
                      <ion-icon v-if="etapeKyc >= 3" :icon="shieldCheckmarkOutline" /><span v-else>3</span>
                    </span>
                    <span>Validée</span>
                  </div>
                </div>

                <p
                  v-if="profile.kyc_statut === 'refuse' && profile.kyc_motif_refus"
                  class="message message-erreur"
                >
                  Motif du refus : {{ profile.kyc_motif_refus }}
                </p>
                <p v-if="profile.kyc_statut === 'en_attente'" class="message message-info">
                  Votre pièce est en cours de vérification par l'accueil.
                </p>
                <p v-if="profile.kyc_statut === 'valide'" class="message message-ok">
                  Identité vérifiée : vous pouvez accéder au parking.
                </p>

                <!-- Aperçu de la pièce -->
                <div v-if="pieceIdentite" class="apercu-cadre">
                  <img :src="pieceIdentite" alt="Pièce d'identité" class="apercu" />
                </div>
                <div v-else class="apercu-vide">
                  <ion-icon :icon="idCardOutline" />
                  <span>Aucune pièce envoyée</span>
                </div>

                <ion-button
                  v-if="profile.kyc_statut !== 'valide'"
                  expand="block"
                  class="btn-secondaire"
                  :disabled="envoi"
                  @click="uploadImage"
                >
                  <ion-spinner v-if="envoi" name="crescent" />
                  <template v-else>
                    <ion-icon slot="start" :icon="cloudUploadOutline" />
                    {{ pieceIdentite ? "Changer la pièce" : "Ajouter ma pièce" }}
                  </template>
                </ion-button>

                <p v-if="erreur" class="message message-erreur">{{ erreur }}</p>
                <p v-if="info" class="message message-ok">{{ info }}</p>
              </section>

              <!-- ===================== DÉCONNEXION ===================== -->
              <button type="button" class="deconnexion" @click="seDeconnecter">
                <ion-icon :icon="logOutOutline" />
                Se déconnecter
              </button>
            </div>
          </div>
        </template>

        <!-- Profil en cours de chargement -->
        <div v-else class="etat">
          <ion-spinner name="crescent" />
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { IonPage, IonIcon, IonContent, IonButton, IonInput, IonSpinner } from "@ionic/vue";
import {
  logOutOutline,
  personOutline,
  callOutline,
  carOutline,
  mailOutline,
  idCardOutline,
  cloudUploadOutline,
  calendarOutline,
  checkmark,
  shieldCheckmarkOutline,
  saveOutline,
} from "ionicons/icons";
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

// ---------- 3. Aides à l'affichage (design) ----------
// Initiales pour l'avatar : "Rakoto Jean" -> "RJ"
const initiales = computed(() => {
  const nom = profile.value?.nom_complet?.trim() || profile.value?.email || "?";
  return nom
    .split(/\s+/)
    .slice(0, 2)
    .map((mot) => mot.charAt(0).toUpperCase())
    .join("");
});

// "Membre depuis décembre 2026"
const membreDepuis = computed(() => {
  const ts = profile.value?.createdAt;
  if (!ts) return "";
  return ts.toDate().toLocaleString("fr-FR", { month: "long", year: "numeric" });
});

// Aperçu de la plaque pendant la saisie
const plaqueAffichee = computed(() => form.plaque_defaut.trim().toUpperCase() || "1234 TBA");

// Étapes de la vérification d'identité : 1 envoyée, 2 en vérification, 3 validée
const etapeKyc = computed(() => {
  switch (profile.value?.kyc_statut) {
    case "en_attente":
      return 2;
    case "valide":
      return 3;
    default:
      return profile.value?.kyc_document_base64 ? 1 : 0;
  }
});

</script>

<!-- Le CSS de cette page est dans src/theme/client/profil.css -->
<style scoped src="@/theme/client/profil.css"></style>
