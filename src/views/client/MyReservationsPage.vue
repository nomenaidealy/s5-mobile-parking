<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Mes réservations</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <!-- Les deux onglets -->
        <ion-segment v-model="onglet">
          <ion-segment-button value="actives">
            <ion-label>Actives & à venir ({{ actives.length }})</ion-label>
          </ion-segment-button>
          <ion-segment-button value="historique">
            <ion-label>Historique</ion-label>
          </ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <!-- Chargement / erreur -->
      <div v-if="loading" class="centre">
        <ion-spinner />
      </div>
      <ion-text v-else-if="erreur" color="danger">
        <p class="centre">{{ erreur }}</p>
      </ion-text>

      <template v-else>
        <!-- Liste vide -->
        <div v-if="liste.length === 0" class="centre vide">
          <p>
            {{ onglet === "actives" ? "Aucune réservation en cours ou à venir." : "Aucune réservation passée." }}
          </p>
          <ion-button v-if="onglet === 'actives'" fill="outline" router-link="/client/places">
            Réserver une place
          </ion-button>
        </div>

        <!-- Liste des réservations -->
        <ion-list v-else>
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
              <p v-if="r.statut === 'terminee'">Montant : {{ formatTarif(r.montant_total) }}</p>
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
  IonList, IonItem, IonButton, IonSpinner, IonText,
} from "@ionic/vue";
import { useMesReservations } from "@/composables/useReservations";
import ReservationStatusBadge from "@/components/ReservationStatusBadge.vue";
import { formatDateTime, formatDureePrevue, formatTarif } from "@/utils/format";

const { actives, historique, loading, erreur } = useMesReservations();

const onglet = ref<"actives" | "historique">("actives");

// La liste affichée dépend de l'onglet choisi
const liste = computed(() => (onglet.value === "actives" ? actives.value : historique.value));
</script>

<style scoped>
.centre {
  text-align: center;
  margin-top: 40px;
  padding: 0 16px;
}
.vide {
  color: var(--ion-color-medium);
}
</style>