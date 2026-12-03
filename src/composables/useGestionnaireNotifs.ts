import { onUnmounted } from 'vue';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { db } from '@/firebase/config';
import type { ParkingPlace, Reservation, UserProfile } from '@/types/parking';

export function useGestionnaireNotifications(onPendingKycChange: (count: number) => void) {
  if (Capacitor.isNativePlatform()) {
    LocalNotifications.requestPermissions();
  }

  let notifCounter = 1;
  const notify = async (title: string, body: string) => {
    if (!Capacitor.isNativePlatform()) return;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifCounter++,
          title,
          body,
          schedule: { at: new Date(Date.now() + 300) }
        }
      ]
    });
  };

  // 1. Suivi KYC en attente (nouvelles soumissions + resoumissions après refus)
  let initKyc = true;
  const unsubKyc = onSnapshot(
    query(
      collection(db, 'users'),
      where('role', '==', 'client'),
      where('kyc_statut', '==', 'en_attente')
    ),
    (snap) => {
      onPendingKycChange(snap.size);

      if (initKyc) {
        initKyc = false;
        return;
      }

      snap.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const client = change.doc.data() as UserProfile;
          const isResubmission = Boolean(client.kyc_motif_refus);

          notify(
            isResubmission ? 'Dossier KYC resoumis' : 'Nouveau dossier KYC à vérifier',
            `${client.nom_complet || 'Un client'} a ${isResubmission ? 'mis à jour' : 'soumis'} sa pièce d'identité.`
          );
        }
      });
    },
    (error) => {
      console.error('Erreur listener notifications KYC :', error);
    }
  );

  // 2. Nouvelles réservations créées par un client
  let initRes = true;
  const unsubRes = onSnapshot(
    query(collection(db, 'reservations'), where('statut', '==', 'reservee')),
    (snap) => {
      if (initRes) {
        initRes = false;
        return;
      }

      snap.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const res = change.doc.data() as Reservation;
          notify(
            'Nouvelle réservation',
            `${res.plaque_vehicule} (${res.client_nom}) a réservé la place ${res.place_numero}.`
          );
        }
      });
    },
    (error) => {
      console.error('Erreur listener notifications réservations :', error);
    }
  );

  // 3. Alerte saturation du parking (<= 1 place libre)
  let lowCapacityNotified = false;
  const unsubPlaces = onSnapshot(
    collection(db, 'places'),
    (snap) => {
      if (snap.empty) return;
      const places = snap.docs.map((d) => d.data() as ParkingPlace);
      const freeCount = places.filter((p) => p.statut === 'libre').length;

      if (freeCount <= 1 && !lowCapacityNotified) {
        lowCapacityNotified = true;
        notify(
          'Parking presque complet',
          `Attention : il ne reste que ${freeCount} place(s) libre(s).`
        );
      } else if (freeCount > 1) {
        lowCapacityNotified = false;
      }
    },
    (error) => {
      console.error('Erreur listener notifications places :', error);
    }
  );

  onUnmounted(() => {
    unsubKyc();
    unsubRes();
    unsubPlaces();
  });
}