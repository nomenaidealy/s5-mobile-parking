import { db } from "@/firebase/config";
import { doc, updateDoc } from "firebase/firestore";

export async function approveClientKyc(clientUid: string): Promise<void> {
    const userRef = doc(db, 'clients', clientUid);
    await updateDoc(userRef, {
        kyc_statut: 'valide',
        kyc_motif_refus: null
    })
}

export async function rejectClientKyc(clientUid: string, motif: string): Promise<void> {
    const userRef = doc(db, 'clients', clientUid);
    await updateDoc(userRef, {
        kyc_statut: 'refuse',
        kyc_motif_refus: motif.trim() || 'Document non conforme'
    })
}