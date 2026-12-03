import { collection, doc, getDoc, getDocs, Timestamp, writeBatch, type DocumentSnapshot, type Transaction } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { PLACE_ZONES, type ConfigTarification, type ParkingPlace, type PlaceZone, type ReglesTarif } from '@/types/parking';
import { TARIFICATION_PAR_DEFAUT } from '@/config/reglesParking';

export function refConfigTarification() {
    return doc(db, 'config', 'tarification');
}

/** Règles de chaque zone : celles enregistrées par l'admin, sinon les valeurs par défaut. */
export function zonesDepuisDocument(snap: DocumentSnapshot): Record<PlaceZone, ReglesTarif> {
    const zones = { ...TARIFICATION_PAR_DEFAUT };
    if (!snap.exists()) {
        return zones;
    }

    const config = snap.data() as ConfigTarification;
    for (const zone of PLACE_ZONES) {
        if (config.zones && config.zones[zone]) {
            zones[zone] = { ...TARIFICATION_PAR_DEFAUT[zone], ...config.zones[zone] };
        }
    }
    return zones;
}

export async function lireTarification(tx?: Transaction): Promise<{ zones: Record<PlaceZone, ReglesTarif>; existe: boolean }> {
    let snap: DocumentSnapshot;
    if (tx) {
        snap = await tx.get(refConfigTarification());
    } else {
        snap = await getDoc(refConfigTarification());
    }
    return { zones: zonesDepuisDocument(snap), existe: snap.exists() };
}

/** Les règles Firestore exigent que le tarif d'une place soit celui de sa zone. */
export async function tarifDeZone(zone: PlaceZone): Promise<number> {
    const tarification = await lireTarification();
    if (!tarification.existe) {
        throw new Error("La tarification n'a pas encore été enregistrée par l'administrateur.");
    }
    return tarification.zones[zone].tarif_horaire;
}

function verifierRegles(zone: PlaceZone, regles: ReglesTarif): void {
    if (!(regles.tarif_horaire > 0)) {
        throw new Error(`${zone} : le tarif horaire doit être supérieur à 0 Ar.`);
    }
    if (!(regles.franchise_minutes >= 0 && regles.franchise_minutes <= 120)) {
        throw new Error(`${zone} : la franchise doit être entre 0 et 120 minutes.`);
    }
    if (!(regles.plafond_journalier_heures >= 1 && regles.plafond_journalier_heures <= 24)) {
        throw new Error(`${zone} : le plafond journalier doit être entre 1 et 24 heures.`);
    }
    if (!(regles.taux_majoration_depassement >= 0 && regles.taux_majoration_depassement <= 5)) {
        throw new Error(`${zone} : la majoration doit être entre 0 et 500 %.`);
    }
    if (!(regles.forfait_ticket_perdu >= 0)) {
        throw new Error(`${zone} : le forfait ticket perdu ne peut pas être négatif.`);
    }
}

/**
 * Enregistre la tarification et applique le nouveau tarif horaire à toutes les places
 * de chaque zone. Les réservations déjà faites gardent leur tarif.
 * Renvoie le nombre de places mises à jour.
 */
export async function enregistrerTarification(zones: Record<PlaceZone, ReglesTarif>, adminUid: string): Promise<number> {
    const nouvellesZones = { ...TARIFICATION_PAR_DEFAUT };
    for (const zone of PLACE_ZONES) {
        const regles: ReglesTarif = {
            tarif_horaire: Number(zones[zone].tarif_horaire),
            franchise_minutes: Number(zones[zone].franchise_minutes),
            plafond_journalier_heures: Number(zones[zone].plafond_journalier_heures),
            taux_majoration_depassement: Number(zones[zone].taux_majoration_depassement),
            forfait_ticket_perdu: Number(zones[zone].forfait_ticket_perdu)
        };
        verifierRegles(zone, regles);
        nouvellesZones[zone] = regles;
    }

    const batch = writeBatch(db);
    const config: ConfigTarification = {
        zones: nouvellesZones,
        majLe: Timestamp.now(),
        majPar: adminUid
    };
    batch.set(refConfigTarification(), config);

    const places = await getDocs(collection(db, 'places'));
    let placesModifiees = 0;
    for (const placeDoc of places.docs) {
        const place = placeDoc.data() as ParkingPlace;
        const nouveauTarif = nouvellesZones[place.zone]?.tarif_horaire;
        if (nouveauTarif !== undefined && place.tarif_horaire !== nouveauTarif) {
            batch.update(placeDoc.ref, { tarif_horaire: nouveauTarif });
            placesModifiees++;
        }
    }

    await batch.commit();
    return placesModifiees;
}
