// src/services/notificationService.ts
// Notifications locales déclenchées par les changements Firestore (plan gratuit Spark :
// pas de serveur, c'est l'appli elle-même qui écoute et affiche les notifications).
import { LocalNotifications } from "@capacitor/local-notifications";
import { collection, doc, onSnapshot, query, where, type Unsubscribe } from "firebase/firestore";
import { db } from "@/firebase/config";
import type { KycStatut, Reservation, ReservationStatut, UserProfile } from "@/types/parking";
import { formatTarif } from "@/utils/format";

// ---------------------------------------------------------------------------
// 1. Permission
// ---------------------------------------------------------------------------
let permissionAccordee = false;

/** À appeler au démarrage de l'appli. Renvoie true si l'utilisateur accepte. */
export async function demanderPermissionNotifications(): Promise<boolean> {
  try {
    let etat = await LocalNotifications.checkPermissions();
    if (etat.display === "prompt" || etat.display === "prompt-with-rationale") {
      etat = await LocalNotifications.requestPermissions();
    }
    permissionAccordee = etat.display === "granted";
  } catch (e) {
    console.warn("Notifications indisponibles :", e);
    permissionAccordee = false;
  }
  return permissionAccordee;
}

// ---------------------------------------------------------------------------
// 2. Afficher / programmer une notification
// ---------------------------------------------------------------------------

// Android exige un id entier (32 bits). On en génère un nouveau à chaque fois.
let compteurId = 1;
function nouvelId(): number {
  compteurId = (compteurId % 100000) + 1;
  return compteurId;
}

// Id FIXE dérivé de l'id de réservation : permet d'annuler le rappel plus tard
function idRappel(reservationId: string): number {
  let hash = 0;
  for (const c of reservationId) hash = (hash * 31 + c.charCodeAt(0)) | 0;
  return 200000 + (Math.abs(hash) % 1000000);
}

async function notifier(titre: string, corps: string): Promise<void> {
  if (!permissionAccordee) return;
  try {
    await LocalNotifications.schedule({
      notifications: [{ id: nouvelId(), title: titre, body: corps }],
    });
  } catch (e) {
    console.error("Erreur notification :", e);
  }
}

/** Rappel 15 min avant la fin prévue (fonctionne même appli fermée). */
async function programmerRappelFin(r: Reservation): Promise<void> {
  if (!permissionAccordee || !r.id || !r.heure_entree_reelle || !r.duree_prevue_heures) return;

  const fin = r.heure_entree_reelle.toMillis() + r.duree_prevue_heures * 3600000;
  const rappel = new Date(fin - 15 * 60000);
  const maintenant = Date.now();

  const notifications = [];
  if (rappel.getTime() > maintenant) {
    notifications.push({
      id: idRappel(r.id),
      title: "Fin de stationnement bientôt",
      body: `Il reste 15 minutes sur la place ${r.place_numero}.`,
      schedule: { at: rappel, allowWhileIdle: true },
    });
  }
  if (fin > maintenant) {
    notifications.push({
      id: idRappel(r.id) + 1,
      title: "Durée prévue dépassée",
      body: r.regles_tarif?.taux_majoration_depassement
        ? `Chaque heure supplémentaire sur la place ${r.place_numero} est majorée de ${Math.round(r.regles_tarif.taux_majoration_depassement * 100)} %.`
        : `Les heures supplémentaires sur la place ${r.place_numero} sont facturées en plus.`,
      schedule: { at: new Date(fin), allowWhileIdle: true },
    });
  }
  if (notifications.length === 0) return;

  try {
    await LocalNotifications.schedule({ notifications });
  } catch (e) {
    console.error("Erreur programmation rappel :", e);
  }
}

async function annulerRappelFin(reservationId: string): Promise<void> {
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: idRappel(reservationId) }, { id: idRappel(reservationId) + 1 }],
    });
  } catch {
    // pas de rappel programmé : rien à faire
  }
}

// ---------------------------------------------------------------------------
// 3. Écoute des changements Firestore
// ---------------------------------------------------------------------------
let stopProfil: Unsubscribe | null = null;
let stopReservations: Unsubscribe | null = null;

/**
 * Démarre l'écoute pour un client connecté.
 * Principe : on mémorise l'ANCIEN statut et on notifie seulement quand il CHANGE.
 * (Au premier chargement, on mémorise sans notifier.)
 */
export function demarrerNotifications(uid: string): void {
  arreterNotifications();

  // --- 3a. Profil : changement de kyc_statut ---
  let ancienKyc: KycStatut | null = null;

  stopProfil = onSnapshot(doc(db, "users", uid), (snap) => {
    if (!snap.exists()) return;
    const profil = snap.data() as UserProfile;
    const nouveau = profil.kyc_statut;

    if (ancienKyc !== null && ancienKyc !== nouveau) {
      if (nouveau === "valide") {
        notifier("Identité vérifiée ", "Votre pièce d'identité a été approuvée. Vous pouvez accéder au parking.");
      } else if (nouveau === "refuse") {
        notifier(
          "Pièce d'identité refusée",
          profil.kyc_motif_refus
            ? `Motif : ${profil.kyc_motif_refus}`
            : "Merci d'envoyer une nouvelle photo depuis votre profil."
        );
      }
    }
    ancienKyc = nouveau;
  });

  // --- 3b. Réservations : passage à 'en_cours' puis 'terminee' ---
  const anciensStatuts = new Map<string, ReservationStatut>();
  let premierChargement = true;

  stopReservations = onSnapshot(
    query(collection(db, "reservations"), where("id_client", "==", uid)),
    (snapshot) => {
      for (const d of snapshot.docs) {
        const r = { id: d.id, ...d.data() } as Reservation;
        const ancien = anciensStatuts.get(d.id);

        if (!premierChargement && ancien && ancien !== r.statut) {
          if (r.statut === "en_cours") {
            notifier("Stationnement démarré", `Place ${r.place_numero} — bon séjour !`);
            programmerRappelFin(r);
          } else if (r.statut === "terminee") {
            notifier(
              "Session terminée",
              `Place ${r.place_numero} libérée. Montant : ${formatTarif(r.montant_total)}.`
            );
            annulerRappelFin(d.id);
          } else if (r.statut === "annulee") {
            annulerRappelFin(d.id);
          } else if (r.statut === "expiree") {
            notifier(
              "Réservation expirée",
              `Vous n'êtes pas arrivé à temps : la place ${r.place_numero} a été libérée.`
            );
          }
        }

        // Si l'appli redémarre pendant une session, on reprogramme le rappel
        if (premierChargement && r.statut === "en_cours") {
          programmerRappelFin(r);
        }

        anciensStatuts.set(d.id, r.statut);
      }
      premierChargement = false;
    }
  );
}

/** Arrête l'écoute (déconnexion, ou compte gestionnaire). */
export function arreterNotifications(): void {
  if (stopProfil) {
    stopProfil();
    stopProfil = null;
  }
  if (stopReservations) {
    stopReservations();
    stopReservations = null;
  }
}