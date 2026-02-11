import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("documents");
const clientsCollection = firestore.collection("clients");

router.get("/documents", requireAuth, requireRole(["seller", "client"]), async (req, res) => {
  const requestedClientId = req.query.clientId as string | undefined;

  const isClient = req.user?.role === "client";
  const isSeller = req.user?.role === "seller";

  const clientId = isClient ? req.user!.uid : requestedClientId;
  const sellerId = isSeller ? req.user!.uid : undefined;

  if (isSeller && requestedClientId) {
    const clientDoc = await clientsCollection.doc(requestedClientId).get();
    const ownerSellerId = clientDoc.exists ? (clientDoc.data() as any)?.sellerId : undefined;
    if (!ownerSellerId || ownerSellerId !== sellerId) {
      return res.status(404).json({ message: "Not found" });
    }
  }

  try {
    let query = collection.orderBy("createdAt", "desc");

    if (isClient && clientId) {
      query = query.where("clientId", "==", clientId);
    } else if (isSeller && sellerId) {
      query = query.where("sellerId", "==", sellerId);
      if (clientId) {
        query = query.where("clientId", "==", clientId);
      }
    }

    const snapshot = await query.limit(100).get();
    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    return res.json({ items });
  } catch (error: any) {
    const message = typeof error?.message === "string" ? error.message : "";

    // Avoid crashing when composite indexes are missing.
    if (error?.code === 9 || message.includes("requires an index")) {
      try {
        let snapshot: FirebaseFirestore.QuerySnapshot;

        if (isClient && clientId) {
          snapshot = await collection.where("clientId", "==", clientId).limit(200).get();
        } else if (isSeller && sellerId && clientId) {
          // Ownership already validated above.
          snapshot = await collection.where("clientId", "==", clientId).limit(200).get();
        } else if (isSeller && sellerId) {
          snapshot = await collection.where("sellerId", "==", sellerId).limit(200).get();
        } else {
          snapshot = await collection.limit(0).get();
        }

        const items = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() } as any))
          .sort((a, b) => {
            const aTime = Date.parse(a.createdAt ?? "") || 0;
            const bTime = Date.parse(b.createdAt ?? "") || 0;
            return bTime - aTime;
          })
          .slice(0, 100);
        return res.json({ items });
      } catch (fallbackError) {
        console.error("Failed to load documents (fallback):", fallbackError);
      }
    }

    console.error("Failed to load documents:", error);
    return res.status(500).json({
      message: "Failed to load documents",
      ...(message ? { details: message } : {}),
    });
  }
});

router.post("/documents", requireAuth, requireRole(["seller"]), async (req, res) => {
  const { clientId, name, type, description, url, storagePath } = req.body ?? {};
  if (!clientId || !name || (!url && !storagePath)) {
    return res
      .status(400)
      .json({ message: "clientId, name and url or storagePath are required" });
  }

  const clientDoc = await clientsCollection.doc(clientId).get();
  const ownerSellerId = clientDoc.exists ? (clientDoc.data() as any)?.sellerId : undefined;
  if (!ownerSellerId || ownerSellerId !== req.user!.uid) {
    return res.status(404).json({ message: "Not found" });
  }

  const doc = await collection.add({
    clientId,
    sellerId: req.user!.uid,
    name,
    type: type ?? "",
    description: description ?? "",
    url: url ?? "",
    storagePath: storagePath ?? "",
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: doc.id });
});

router.patch(
  "/documents/:id",
  requireAuth,
  requireRole(["seller"]),
  async (req, res) => {
    const { id } = req.params;
    const { clientId: nextClientId, name, type, description, url, storagePath } = req.body ?? {};

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }

    const data = existing.data() as any;
    const existingSellerId = data?.sellerId as string | undefined;
    if (existingSellerId && existingSellerId !== req.user!.uid) {
      return res.status(404).json({ message: "Not found" });
    }

    if (!existingSellerId) {
      const clientId = String(data?.clientId ?? "");
      const clientDoc = clientId ? await clientsCollection.doc(clientId).get() : null;
      const ownerSellerId = clientDoc?.exists ? (clientDoc.data() as any)?.sellerId : undefined;
      if (!ownerSellerId || ownerSellerId !== req.user!.uid) {
        return res.status(404).json({ message: "Not found" });
      }
    }

    if (nextClientId) {
      const clientDoc = await clientsCollection.doc(nextClientId).get();
      const ownerSellerId = clientDoc.exists ? (clientDoc.data() as any)?.sellerId : undefined;
      if (!ownerSellerId || ownerSellerId !== req.user!.uid) {
        return res.status(404).json({ message: "Not found" });
      }
    }

    await docRef.set(
      {
        ...(nextClientId && { clientId: nextClientId }),
        ...(name && { name }),
        ...(type && { type }),
        ...(description && { description }),
        ...(url && { url }),
        ...(storagePath && { storagePath }),
        sellerId: req.user!.uid,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    res.json({ id });
  }
);

router.delete(
  "/documents/:id",
  requireAuth,
  requireRole(["seller"]),
  async (req, res) => {
    const { id } = req.params;
    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }

    const data = existing.data() as any;
    const existingSellerId = data?.sellerId as string | undefined;
    if (existingSellerId && existingSellerId !== req.user!.uid) {
      return res.status(404).json({ message: "Not found" });
    }

    if (!existingSellerId) {
      const clientId = String(data?.clientId ?? "");
      const clientDoc = clientId ? await clientsCollection.doc(clientId).get() : null;
      const ownerSellerId = clientDoc?.exists ? (clientDoc.data() as any)?.sellerId : undefined;
      if (!ownerSellerId || ownerSellerId !== req.user!.uid) {
        return res.status(404).json({ message: "Not found" });
      }
    }

    await docRef.delete();
    res.status(204).send();
  }
);

export default router;
