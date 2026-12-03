import { Timestamp } from 'firebase/firestore';

export type UserRole = 'client' | 'gestionnaire';
export type KycStatut = 'non_soumis' | 'en_attente' | 'valide' | 'refuse';
export const PLACE_ZONES = ['Sous-sol', 'Extérieur', 'VIP', 'Électrique'] as const;
export type PlaceZone = (typeof PLACE_ZONES)[number];
export type PlaceStatut = 'libre' | 'reservee' | 'occupee';
export type ReservationStatut = 'reservee' | 'en_cours' | 'terminee' | 'annulee' | 'expiree';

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
}

export interface KycDocument {
  uid: string;
  image_base64: string;
  envoyeLe: Timestamp;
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
  id_client: string;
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
  /** Tarif figé au moment de la réservation (absent sur les anciennes réservations) */
  tarif_horaire?: number;
}