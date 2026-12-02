import type { Timestamp } from 'firebase/firestore';

// nataoko aloha fa ampiasaiko
export type UserRole = 'client' | 'gestionnaire';


export type KycStatut = 'non_soumis' | 'en_attente' | 'valide' | 'refuse';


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