import { Timestamp } from 'firebase/firestore';

export type UserRole = 'client' | 'gestionnaire' | 'admin';
export type KycStatut = 'non_soumis' | 'en_attente' | 'valide' | 'refuse';
export const PLACE_ZONES = ['Sous-sol', 'Extérieur', 'VIP', 'Électrique'] as const;
export type PlaceZone = (typeof PLACE_ZONES)[number];
export type PlaceStatut = 'libre' | 'reservee' | 'occupee';
export type ReservationStatut = 'reservee' | 'en_cours' | 'terminee' | 'annulee' | 'expiree';
export type ModePaiement = 'especes' | 'mobile_money' | 'carte';

/** Personne (gestionnaire ou admin) qui a effectué une action */
export interface Intervenant {
  uid: string;
  nom: string;
}

export interface UserProfile {
  uid: string;
  role: UserRole;
  nom_complet: string;
  email: string;
  telephone: string;
  plaque_defaut: string;
  kyc_statut: KycStatut;
  kyc_document_base64: string | null;
  kyc_motif_refus: string | null;
  fcmToken: string | null;
  createdAt: Timestamp;
  reservations_actives?: string[];
  kyc_decide_par?: Intervenant | null;
  kyc_decide_le?: Timestamp | null;
}

export interface KycDocument {
  uid: string;
  image_base64: string;
  envoyeLe: Timestamp;
}

export interface ReglesTarif {
  tarif_horaire: number;
  franchise_minutes: number;
  plafond_journalier_heures: number;
  taux_majoration_depassement: number;
  /** Ajouté au montant si un véhicule entré sans réservation sort sans son ticket */
  forfait_ticket_perdu: number;
}

/** Document config/tarification, modifiable uniquement par l'admin */
export interface ConfigTarification {
  zones: Record<PlaceZone, ReglesTarif>;
  majLe: Timestamp;
  majPar: string;
}

export interface ParkingPlace {
  id?: string;
  numero: string;
  zone: PlaceZone;
  tarif_horaire: number;
  statut: PlaceStatut;
  reservation_active_id: string | null;
  
}

export interface Reservation {
  id?: string;
  /** null pour un véhicule entré sans réservation */
  id_client: string | null;
  client_nom: string;
  client_kyc_statut: KycStatut;
  id_place: string;
  place_numero: string;
  plaque_vehicule: string;
  qr_token: string;
  statut: ReservationStatut;
  date_debut_prevue: Timestamp;
  heure_entree_reelle: Timestamp | null;
  heure_sortie_reelle: Timestamp | null;
  montant_total: number;
  createdAt: Timestamp;
  duree_prevue_heures: number;
  tarif_horaire?: number;
  /** Règles de prix figées à la réservation (à l'entrée pour un véhicule sans réservation) */
  regles_tarif?: ReglesTarif;
  heures_facturees?: number;
  majoration?: number;
  mode_paiement?: ModePaiement | null;
  ticket_perdu?: boolean;
  forfait_ticket_perdu?: number;
  entree_validee_par?: Intervenant;
  encaisse_par?: Intervenant;
}