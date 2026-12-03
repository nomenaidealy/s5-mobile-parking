<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Réservations</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment v-model="onglet">
          <ion-segment-button value="actives">
            <ion-label>En cours ({{ actives.length }})</ion-label>
          </ion-segment-button>
          <ion-segment-button value="historique">
            <ion-label>Historique</ion-label>
          </ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <!-- Chargement / erreur -->
      <div v-if="loading" class="centre">
        <ion-spinner />
      </div>
      <ion-text v-else-if="erreur" color="danger">
        <p class="centre">{{ erreur }}</p>
      </ion-text>

      <template v-else>
        <div v-if="liste.length === 0" class="vide">
          <ion-icon :icon="calendarOutline" />
          <p>{{ onglet === "actives" ? "Aucune réservation en cours." : "Aucun historique." }}</p>
          <ion-button v-if="onglet === 'actives'" fill="outline" router-link="/client/places">
            Réserver
          </ion-button>
        </div>

        <ion-list v-else class="carte" lines="full">
          <ion-item
            v-for="r in liste"
            :key="r.id"
            :router-link="`/client/reservation/${r.id}`"
            detail
          >
            <ion-label>
              <h2>Place {{ r.place_numero }}</h2>
              <p>{{ formatDateTime(r.date_debut_prevue) }}</p>
              <p>{{ r.plaque_vehicule }} · {{ formatDureePrevue(r.duree_prevue_heures) }}</p>
              <p v-if="r.statut === 'terminee'">{{ formatTarif(r.montant_total) }}</p>
            </ion-label>
            <ReservationStatusBadge slot="end" :statut="r.statut" />
          </ion-item>
        </ion-list>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonSegment, IonSegmentButton, IonLabel,
  IonList, IonItem, IonButton, IonSpinner, IonText, IonIcon,
} from "@ionic/vue";
import { calendarOutline } from "ionicons/icons";
import { useMesReservations } from "@/composables/useReservations";
import ReservationStatusBadge from "@/components/ReservationStatusBadge.vue";
import { formatDateTime, formatDureePrevue, formatTarif } from "@/utils/format";

const { actives, historique, loading, erreur } = useMesReservations();

const onglet = ref<"actives" | "historique">("actives");

// La liste affichée dépend de l'onglet choisi
const liste = computed(() => (onglet.value === "actives" ? actives.value : historique.value));
</script>
