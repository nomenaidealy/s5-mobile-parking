<template>
  <ion-page>
    <ion-content :fullscreen="true" class="fond">
      <div class="conteneur">
        <!-- ===== En-tête ===== -->
        <header class="entete">
          <span class="pastille">
            <ion-icon :icon="locationOutline" />
            Mobile Park
          </span>
          <h1 class="titre">Trouvez votre place</h1>
          <p class="aide">Choisissez une zone et réservez en quelques secondes.</p>
        </header>

        <!-- ===== 1. Statistiques ===== -->
        <section class="stats">
          <div class="stat-principale">
            <p class="stat-valeur">
              {{ freePlacesCount }}<span class="stat-total"> / {{ total }}</span>
            </p>
            <p class="stat-libelle">places libres</p>
          </div>

          <div class="stat-occupation">
            <div class="stat-ligne">
              <span class="stat-libelle">Occupation</span>
              <span class="stat-pourcent">{{ tauxOccupation }} %</span>
            </div>
            <ion-progress-bar
              :value="tauxOccupation / 100"
              :class="['barre', { pleine: tauxOccupation > 80 }]"
            />
          </div>
        </section>

        <!-- ===== 2. Filtres par zone (pilules) ===== -->
        <nav class="filtres">
          <button
            v-for="z in filtres"
            :key="z"
            type="button"
            :class="['filtre', { actif: zoneChoisie === z }]"
            @click="zoneChoisie = z"
          >
            {{ z }}
          </button>
        </nav>

        <!-- ===== 3. Chargement / erreur ===== -->
        <div v-if="loading" class="centre">
          <ion-spinner name="crescent" />
        </div>
        <p v-else-if="erreur" class="centre message-erreur">{{ erreur }}</p>

        <!-- ===== 4. Liste des places libres ===== -->
        <template v-else>
          <p v-if="placesFiltrees.length > 0" class="compteur">
            {{ placesFiltrees.length }} place{{ placesFiltrees.length > 1 ? "s" : "" }} disponible{{ placesFiltrees.length > 1 ? "s" : "" }}
          </p>

          <div class="grille">
            <PlaceCard
              v-for="p in placesFiltrees"
              :key="p.id"
              :place="p"
              @reserver="reserver"
            />
          </div>

          <div v-if="placesFiltrees.length === 0" class="vide">
            <div class="vide-icone">
              <ion-icon :icon="carOutline" />
            </div>
            <p class="vide-titre">Aucune place libre</p>
            <p class="vide-texte">Essayez une autre zone ou revenez dans quelques minutes.</p>
          </div>
        </template>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import {
  IonPage, IonContent,
  IonProgressBar,
  IonSpinner, IonIcon,
} from "@ionic/vue";
import { carOutline, locationOutline } from "ionicons/icons";
import { usePlaces } from "@/composables/usePlaces";
import PlaceCard from "@/components/PlaceCard.vue";
import type { ParkingPlace, PlaceZone } from "@/types/parking";
import { trierZones } from "@/config/reglesParking";

const router = useRouter();

// a) Données en temps réel
const { places, loading, erreur, total, freePlacesCount, tauxOccupation } = usePlaces();

// b) Filtres
// Les types de place sont créés par l'admin : on propose ceux qui existent dans le parking
type Filtre = "Toutes" | PlaceZone;
const filtres = computed<Filtre[]>(() => {
  const zones = new Set(places.value.map((p) => p.zone));
  return ["Toutes", ...trierZones([...zones])];
});
const zoneChoisie = ref<Filtre>("Toutes");

// c) Places libres de la zone choisie
const placesFiltrees = computed(() =>
  places.value.filter(
    (p) =>
      p.statut === "libre" &&
      (zoneChoisie.value === "Toutes" || p.zone === zoneChoisie.value)
  )
);

// d) Aller au formulaire de réservation
function reserver(place: ParkingPlace) {
  router.push(`/client/reserver/${place.id}`);
}
</script>

<!-- Le CSS de cette page est dans src/theme/client/places.css -->
<style scoped src="@/theme/client/places.css"></style>
