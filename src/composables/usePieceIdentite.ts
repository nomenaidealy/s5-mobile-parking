import { computed, onUnmounted, ref, watch, type Ref } from "vue";
import { doc, onSnapshot, type Unsubscribe } from "firebase/firestore";
import { db } from "@/firebase/config";
import type { KycDocument } from "@/types/parking";

export function usePieceIdentite(
  uid: Ref<string | null | undefined> | string,
  ancienChamp: () => string | null | undefined = () => null
) {
  const imageDocument = ref<string | null>(null);
  const loading = ref(true);
  let stop: Unsubscribe | null = null;

  function ecouter(id: string | null | undefined) {
    if (stop) {
      stop();
      stop = null;
    }
    imageDocument.value = null;
    if (!id) {
      loading.value = false;
      return;
    }
    loading.value = true;
    stop = onSnapshot(
      doc(db, "kyc_documents", id),
      (snap) => {
        imageDocument.value = snap.exists() ? ((snap.data() as KycDocument).image_base64 ?? null) : null;
        loading.value = false;
      },
      (err) => {
        console.error("Erreur lecture pièce d'identité :", err);
        loading.value = false;
      }
    );
  }

  if (typeof uid === "string") ecouter(uid);
  else watch(uid, ecouter, { immediate: true });

  onUnmounted(() => {
    if (stop) stop();
  });

  const image = computed(() => imageDocument.value ?? ancienChamp() ?? null);

  return { image, loading };
}
