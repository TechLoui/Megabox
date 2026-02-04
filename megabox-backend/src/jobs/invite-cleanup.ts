import { firestore } from "../config/firebase";

const collection = firestore.collection("invites");

const deleteByQuery = async (query: FirebaseFirestore.Query) => {
  const snapshot = await query.limit(200).get();
  if (snapshot.empty) return 0;

  const batch = firestore.batch();
  snapshot.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
  return snapshot.size;
};

const cleanupOnce = async () => {
  const now = Date.now();
  const thresholdIso = new Date(now - 24 * 60 * 60 * 1000).toISOString();

  let removed = 0;

  // Preferred path for newer docs (timestamp).
  for (;;) {
    const deleted = await deleteByQuery(collection.where("purgeAt", "<=", new Date(now)));
    removed += deleted;
    if (deleted === 0) break;
  }

  // Fallback for older docs (ISO strings).
  for (;;) {
    const deleted = await deleteByQuery(collection.where("usedAt", "<=", thresholdIso));
    removed += deleted;
    if (deleted === 0) break;
  }

  for (;;) {
    const deleted = await deleteByQuery(collection.where("expiresAt", "<=", thresholdIso));
    removed += deleted;
    if (deleted === 0) break;
  }

  return removed;
};

export const startInviteCleanupJob = (intervalMs = 30 * 60 * 1000) => {
  const run = async () => {
    try {
      const removed = await cleanupOnce();
      if (removed > 0) {
        console.log(`[invites] cleaned ${removed}`);
      }
    } catch (err) {
      console.warn("[invites] cleanup failed", err);
    }
  };

  run();
  setInterval(run, intervalMs).unref?.();
};

