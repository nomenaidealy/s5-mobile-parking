<template>
  <ion-page>
    <ion-content :fullscreen="true" class="fond">
      <div class="conteneur">
        <!-- ===== En-tête ===== -->
        <header class="entete">
          <span class="pastille">
            <ion-icon :icon="calendarOutline" />
            Mes réservations
          </span>
          <h1 class="titre">Vos stationnements</h1>
          <p class="aide">Retrouvez vos QR Codes et l'historique de vos passages.</p>
        </header>

        <!-- ===== Chiffres ===== -->
        <section class="chiffres">
          <div class="chiffre chiffre-fonce">
            <span class="chiffre-icone"><ion-icon :icon="carSportOutline" /></span>
            <p class="chiffre-valeur">{{ actives.length }}</p>
            <p class="chiffre-libelle">à venir</p>
          </div>
          <div class="chiffre">
            <span class="chiffre-icone"><ion-icon :icon="checkmarkDoneOutline" /></span>
            <p class="chiffre-valeur">{{ nbTerminees }}</p>
            <p class="chiffre-libelle">terminées</p>
          </div>
          <div class="chiffre">
            <span class="chiffre-icone"><ion-icon :icon="walletOutline" /></span>
            <p class="chiffre-valeur chiffre-petit">{{ formatTarif(totalDepense) }}</p>
            <p class="chiffre-libelle">total payé</p>
          </div>
        </section>

        <!-- ===== Onglets ===== -->
        <div class="onglets">
          <button
            type="button"
            :class="['onglet', { actif: onglet === 'actives' }]"
            @click="onglet = 'actives'"
          >
            À venir
            <span class="onglet-compteur">{{ actives.length }}</span>
          </button>
          <button
            type="button"
            :class="['onglet', { actif: onglet === 'historique' }]"
            @click="onglet = 'historique'"
          >
            Historique
            <span class="onglet-compteur">{{ historique.length }}</span>
          </button>
        </div>

        <!-- ===== Chargement : cartes "squelette" ===== -->
        <div v-if="loading" class="grille">
          <div v-for="n in 3" :key="n" class="squelette">
            <span class="sq sq-date" />
            <div class="sq-lignes">
              <span class="sq sq-l1" />
              <span class="sq sq-l2" />
              <span class="sq sq-l3" />
            </div>
          </div>
        </div>

        <p v-else-if="erreur" class="message-erreur">{{ erreur }}</p>

        <template v-else>
          <!-- ===== Prochaine réservation mise en avant ===== -->
          <section
            v-if="onglet === 'actives' && prochaine"
            :class="['vedette', { 'vedette-live': prochaine.statut === 'en_cours' }]"
            @click="ouvrir(prochaine.id)"
          >
            <div class="vedette-haut">
              <span class="vedette-etiquette">
                {{ prochaine.statut === "en_cours" ? "Stationnement en cours" : "Prochaine réservation" }}
              </span>
              <ReservationStatusBadge :statut="prochaine.statut" />
            </div>

            <div class="vedette-milieu">
              <div>
                <p class="vedette-libelle">Place</p>
                <p class="vedette-place">{{ prochaine.place_numero }}</p>
              </div>
              <div class="vedette-qr">
                <ion-icon :icon="qrCodeOutline" />
              </div>
            </div>

            <div class="vedette-infos">
              <span>
                <ion-icon :icon="timeOutline" />
                {{ quand(prochaine) }}
              </span>
              <span>
                <ion-icon :icon="hourglassOutline" />
                {{ formatDureePrevue(prochaine.duree_prevue_heures) }}
              </span>
              <span class="vedette-plaque">{{ prochaine.plaque_vehicule }}</span>
            </div>

            <button type="button" class="vedette-bouton" @click.stop="ouvrir(prochaine.id)">
              {{ prochaine.statut === "en_cours" ? "Voir le chronomètre" : "Afficher mon QR Code" }}
              <ion-icon :icon="arrowForward" />
            </button>
          </section>

          <!-- ===== Liste vide ===== -->
          <div v-if="liste.length === 0" class="vide">
            <div class="vide-icone">
              <ion-icon :icon="onglet === 'actives' ? carOutline : timeOutline" />
            </div>
            <p class="vide-titre">
              {{ onglet === "actives" ? "Aucune réservation à venir" : "Pas encore d'historique" }}
            </p>
            <p class="vide-texte">
              {{
                onglet === "actives"
                  ? "Réservez une place en quelques secondes."
                  : "Vos stationnements terminés apparaîtront ici."
              }}
            </p>
            <ion-button v-if="onglet === 'actives'" class="btn-principal" router-link="/client/places">
              Réserver une place
              <ion-icon slot="end" :icon="arrowForward" />
            </ion-button>
          </div>

          <!-- ===== Les autres réservations, regroupées ===== -->
          <section v-for="g in groupes" :key="g.titre" class="groupe">
            <h2 class="groupe-titre">
              {{ g.titre }}
              <span class="groupe-nombre">{{ g.items.length }}</span>
            </h2>

            <div class="grille">
              <button
                v-for="r in g.items"
                :key="r.id"
                type="button"
                :class="['resa', `resa-${r.statut}`]"
                @click="ouvrir(r.id)"
              >
                <div class="resa-date">
                  <span class="resa-jour">{{ jour(r.date_debut_prevue) }}</span>
                  <span class="resa-mois">{{ mois(r.date_debut_prevue) }}</span>
                </div>

                <div class="resa-infos">
                  <div class="resa-haut">
                    <p class="resa-place">Place {{ r.place_numero }}</p>
                    <ReservationStatusBadge :statut="r.statut" />
                  </div>

                  <p class="resa-heure">
                    <ion-icon :icon="timeOutline" />
                    {{ heure(r.date_debut_prevue) }} · {{ formatDureePrevue(r.duree_prevue_heures) }}
                  </p>

                  <div class="resa-bas">
                    <span class="resa-plaque">{{ r.plaque_vehicule }}</span>
                    <span v-if="r.statut === 'terminee'" class="resa-montant">
                      {{ formatTarif(r.montant_total) }}
                    </span>
                    <span v-else-if="r.statut === 'reservee'" class="resa-qr">
                      <ion-icon :icon="qrCodeOutline" /> QR Code
                    </span>
                  </div>
                </div>

                <ion-icon :icon="chevronForward" class="resa-fleche" />
              </button>
            </div>
          </section>
        </template>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { IonPage, IonContent, IonButton, IonIcon } from "@ionic/vue";
import {
  calendarOutline,
  carOutline,
  carSportOutline,
  checkmarkDoneOutline,
  walletOutline,
  timeOutline,
  hourglassOutline,
  arrowForward,
  chevronForward,
  qrCodeOutline,
} from "ionicons/icons";
import type { Timestamp } from "firebase/firestore";
import { useMesReservations } from "@/composables/useReservations";
import ReservationStatusBadge from "@/components/ReservationStatusBadge.vue";
import { formatDureePrevue, formatTarif } from "@/utils/format";
import type { Reservation } from "@/types/parking";

const router = useRouter();
const { actives, historique, loading, erreur } = useMesReservations();

const onglet = ref<"actives" | "historique">("actives");

// La liste affichée dépend de l'onglet choisi
const liste = computed(() => (onglet.value === "actives" ? actives.value : historique.value));

function ouvrir(id?: string) {
  if (id) router.push(`/client/reservation/${id}`);
}

// ---------- Chiffres ----------
const nbTerminees = computed(() => historique.value.filter((r) => r.statut === "terminee").length);

const totalDepense = computed(() =>
  historique.value
    .filter((r) => r.statut === "terminee")
    .reduce((somme, r) => somme + (r.montant_total ?? 0), 0)
);

// ---------- Prochaine réservation (mise en avant) ----------
// Priorité à une session en cours, sinon la réservation la plus proche
const prochaine = computed<Reservation | null>(
  () => actives.value.find((r) => r.statut === "en_cours") ?? actives.value[0] ?? null
);

// ---------- Regroupement de la liste ----------
// À venir : "Aujourd'hui", "Demain", "Plus tard" — Historique : par mois
function memeJour(a: Date, b: Date) {
  return a.toDateString() === b.toDateString();
}

const groupes = computed(() => {
  // Dans "À venir", la réservation en vedette n'est pas répétée dans la liste
  const items =
    onglet.value === "actives"
      ? liste.value.filter((r) => r.id !== prochaine.value?.id)
      : liste.value;

  const resultat: { titre: string; items: Reservation[] }[] = [];
  const aujourdhui = new Date();
  const demain = new Date(Date.now() + 86400000);

  for (const r of items) {
    const d = r.date_debut_prevue?.toDate() ?? new Date();
    let titre: string;
    if (onglet.value === "actives") {
      titre = memeJour(d, aujourdhui) ? "Aujourd'hui" : memeJour(d, demain) ? "Demain" : "Plus tard";
    } else {
      titre = d.toLocaleString("fr-FR", { month: "long", year: "numeric" });
      titre = titre.charAt(0).toUpperCase() + titre.slice(1);
    }
    let groupe = resultat.find((g) => g.titre === titre);
    if (!groupe) {
      groupe = { titre, items: [] };
      resultat.push(groupe);
    }
    groupe.items.push(r);
  }
  return resultat;
});

// ---------- Aides à l'affichage des dates ----------
function jour(ts: Timestamp | null | undefined): string {
  return ts ? String(ts.toDate().getDate()).padStart(2, "0") : "--";
}

function mois(ts: Timestamp | null | undefined): string {
  return ts
    ? ts.toDate().toLocaleString("fr-FR", { month: "short" }).replace(".", "").toUpperCase()
    : "";
}

function heure(ts: Timestamp | null | undefined): string {
  return ts ? ts.toDate().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
}

// "Dans 45 min", "Aujourd'hui à 14:30", "Demain à 09:00", "Depuis 10:15"...
function quand(r: Reservation): string {
  if (r.statut === "en_cours" && r.heure_entree_reelle) {
    return `Depuis ${heure(r.heure_entree_reelle)}`;
  }
  const d = r.date_debut_prevue?.toDate();
  if (!d) return "";
  const minutes = Math.round((d.getTime() - Date.now()) / 60000);
  if (minutes < 0) return `Prévue à ${heure(r.date_debut_prevue)}`;
  if (minutes < 60) return `Dans ${minutes} min`;
  if (memeJour(d, new Date())) return `Aujourd'hui à ${heure(r.date_debut_prevue)}`;
  if (memeJour(d, new Date(Date.now() + 86400000))) return `Demain à ${heure(r.date_debut_prevue)}`;
  return d.toLocaleString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
</script>

<!-- Le CSS de cette page est dans src/theme/client/reservations.css -->
<style scoped src="@/theme/client/reservations.css"></style>
