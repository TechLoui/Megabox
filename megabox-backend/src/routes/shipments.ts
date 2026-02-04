import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("shipments");

router.get("/shipments", requireAuth, async (req, res) => {
  const clientId =
    req.user?.role === "client" ? req.user.uid : (req.query.clientId as string | undefined);

  try {
    let query = collection.orderBy("createdAt", "desc");
    if (clientId) {
      query = query.where("clientId", "==", clientId);
    }

    const snapshot = await query.limit(100).get();
    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    return res.json({ items });
  } catch (error: any) {
    const message = typeof error?.message === "string" ? error.message : "";

    // Firestore may require a composite index for (clientId + createdAt). When the index
    // is missing, avoid crashing the API and fall back to a simpler query.
    if (clientId && (error?.code === 9 || message.includes("requires an index"))) {
      try {
        const snapshot = await collection.where("clientId", "==", clientId).limit(100).get();
        const items = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() } as any))
          .sort((a, b) => {
            const aTime = Date.parse(a.createdAt ?? "") || 0;
            const bTime = Date.parse(b.createdAt ?? "") || 0;
            return bTime - aTime;
          });
        return res.json({ items });
      } catch (fallbackError) {
        console.error("Failed to load shipments (fallback):", fallbackError);
      }
    }

    console.error("Failed to load shipments:", error);
    return res.status(500).json({
      message: "Failed to load shipments",
      ...(message ? { details: message } : {}),
    });
  }
});

router.post("/shipments", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { clientId, code, description, eta, status, photos, documents } = req.body ?? {};
  if (!clientId || !code || !eta) {
    return res
      .status(400)
      .json({ message: "clientId, code and eta are required" });
  }

  const doc = await collection.add({
    clientId,
    code,
    description: description ?? "",
    eta,
    status: status ?? "Em transito",
    photos: Array.isArray(photos) ? photos : [],
    documents: Array.isArray(documents) ? documents : [],
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: doc.id });
});

router.patch("/shipments/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  const {
    status,
    issueDescription,
    issuePhotos,
    confirmedAt,
    clientId,
    code,
    eta,
    description,
    photos,
    documents,
  } = req.body ?? {};

  if (req.user?.role === "client") {
    const doc = await collection.doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({ message: "Not found" });
    }
    const data = doc.data();
    if (data?.clientId !== req.user.uid) {
      return res.status(403).json({ message: "Forbidden" });
    }

    await collection.doc(id).set(
      {
        ...(status && { status }),
        ...(issueDescription && { issueDescription }),
        ...(Array.isArray(issuePhotos) && { issuePhotos }),
        ...(confirmedAt && { confirmedAt }),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return res.json({ id });
  }

  await collection.doc(id).set(
    {
      ...(clientId && { clientId }),
      ...(code && { code }),
      ...(eta && { eta }),
      ...(status && { status }),
      ...(description && { description }),
      ...(Array.isArray(photos) && { photos }),
      ...(Array.isArray(documents) && { documents }),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  return res.json({ id });
});

router.delete(
  "/shipments/:id",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const { id } = req.params;
    await collection.doc(id).delete();
    res.status(204).send();
  }
);

export default router;
