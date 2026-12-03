import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { rejects } from "assert";
import { exp } from "firebase/firestore/pipelines";
import { resolve } from "path";

const LARGEUR_MAX = 600;   // pixels
const QUALITE_JPEG = 0.6;  // 0 = très compressé, 1 = qualité max
const POIDS_MAX_KO = 200;  // limite qu'on s'impose (Firestore = 1 Mo max par document)
 

export async function choisirImage(): Promise<string | null> {
    try{
        const photo = Camera.getPhoto({
            source: CameraSource.Prompt,
            resultType:  CameraResultType.DataUrl,
            quality: 90,
            correctOrientation: true,
            promptLabelHeader: "Choisir une image",
            promptLabelPhoto: "Prendre une photo",
            promptLabelPicture: "Choisir dans la galerie",
            promptLabelCancel: "Annuler"
        });
        return (await photo).dataUrl ?? null;
    } catch (error) {
        const message = error instanceof Error ? error.message.toLowerCase() : "";
        if (message.includes("cancel")) return null;
        throw error;
    }
}

export function tailleKo(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] ?? "";
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  const octets = (base64.length * 3) / 4 - padding;
  return Math.round(octets / 1024);
}

export async function chargerImage(dataUrl: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject)=> {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = (err) => reject('impossible de charger image ' + err);
        img.src = dataUrl;
    });

}

function dessinerEnJpeg(img: HTMLImageElement, largeurMax: number, qualite: number): string {
  
  const ratio = Math.min(1, largeurMax / img.width);
  const largeur = Math.round(img.width * ratio);
  const hauteur = Math.round(img.height * ratio);
 
  const canvas = document.createElement("canvas");
  canvas.width = largeur;
  canvas.height = hauteur;
 
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas non disponible.");
 
  
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largeur, hauteur);
  ctx.drawImage(img, 0, 0, largeur, hauteur);
 
  return canvas.toDataURL("image/jpeg", qualite);
}


export async function compresserImage(dataUrl: string): Promise<string> {
  const img = await chargerImage(dataUrl);
 
  let largeur = LARGEUR_MAX;
  let qualite = QUALITE_JPEG;
  let resultat = dessinerEnJpeg(img, largeur, qualite);
 
 
  while (tailleKo(resultat) > POIDS_MAX_KO) {
    if (qualite > 0.3) {
      qualite -= 0.1;          
    } else if (largeur > 300) {
      largeur -= 100;          
    } else {
      throw new Error("Image trop lourde, même après compression.");
    }
    resultat = dessinerEnJpeg(img, largeur, qualite);
  }
 
  return resultat;
}
 

export async function choisirEtCompresserImage(): Promise<string | null> {
  const brute = await choisirImage();
  if (!brute) return null;
  return compresserImage(brute);
}