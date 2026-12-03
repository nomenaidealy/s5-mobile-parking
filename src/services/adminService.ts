import { addDoc, collection, deleteDoc, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { PLACE_ZONES, type ParkingPlace, type PlaceZone, type UserRole } from '@/types/parking';
import { tarifDeZone } from '@/services/tarificationService';

export const LIBELLES_ROLE: Record<UserRole, string> = {
    client: 'Client',
    gestionnaire: 'Gestionnaire',
    admin: 'Administrateur'
};

export async function changerRole(uid: string, role: UserRole): Promise<void> {
    if (role !== 'client' && role !== 'gestionnaire' && role !== 'admin') {
        throw new Error('Rôle inconnu.');
    }
    await updateDoc(doc(db, 'users', uid), { role: role });
}

// ===== Places =====

export type ParkingPlaceFormData = Pick<ParkingPlace, 'numero' | 'zone'>;

/** Le tarif horaire d'une place est celui de sa zone, fixé par l'admin. */
export async function addParkingPlace(data: ParkingPlaceFormData): Promise<void> {
    const cleanNumero = data.numero.trim().toUpperCase();
    if (!cleanNumero) {
        throw new Error('Le numéro de place est obligatoire.');
    }
    const zone = verifierZone(data.zone);

    const existing = await getDocs(
        query(collection(db, 'places'), where('numero', '==', cleanNumero))
    );
    if (!existing.empty) {
        throw new Error(`La place ${cleanNumero} existe déjà.`);
    }

    const newPlaceDoc: Omit<ParkingPlace, 'id'> = {
        numero: cleanNumero,
        zone,
        tarif_horaire: await tarifDeZone(zone),
        statut: 'libre',
        reservation_active_id: null
    };

    await addDoc(collection(db, 'places'), newPlaceDoc);
}

function verifierZone(zone: string): PlaceZone {
    for (const z of PLACE_ZONES) {
        if (z === zone) {
            return z;
        }
    }
    throw new Error(`Zone inconnue. Zones possibles : ${PLACE_ZONES.join(', ')}.`);
}

export async function changerZonePlace(placeId: string, nouvelleZone: string): Promise<void> {
    const zone = verifierZone(nouvelleZone);
    await updateDoc(doc(db, 'places', placeId), {
        zone,
        tarif_horaire: await tarifDeZone(zone)
    });
}

export async function deleteParkingPlace(place: ParkingPlace): Promise<void> {
    if (!place.id) return;
    if (place.statut !== 'libre') {
        throw new Error(`Impossible de supprimer la place ${place.numero} : elle est actuellement ${place.statut}.`);
    }
    await deleteDoc(doc(db, 'places', place.id));
}