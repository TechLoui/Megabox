import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("shipments");
const clientsCollection = firestore.collection("clients");

router.get(
  "/shipments",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const requestedClientId = req.query.clientId as string | undefined;
    const requestedSellerId = req.query.sellerId as string | undefined;

    const isClient = req.user?.role === "client";
    const isSeller = req.user?.role === "seller";
    const isAdmin = req.user?.role === "admin";
    const defaultLimit = isAdmin ? 500 : 200;
    const limitRaw = Number((req.query.limit as string) ?? defaultLimit);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 1000) : defaultLimit;
    const fallbackLimit = Math.min(Math.max(limit * 2, limit), 1000);

    const clientId = isClient ? req.user!.uid : requestedClientId;
    const sellerId = isSeller ? req.user!.uid : isAdmin ? requestedSellerId : undefined;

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
      } else {
        if (sellerId) {
          query = query.where("sellerId", "==", sellerId);
        }
        if (clientId) {
          query = query.where("clientId", "==", clientId);
        }
      }

      const snapshot = await query.limit(limit).get();
      const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      return res.json({ items });
    } catch (error: any) {
      const message = typeof error?.message === "string" ? error.message : "";

      // Firestore may require composite indexes. When missing, avoid crashing the API
      // and fall back to a simpler query + in-memory sort.
      if (error?.code === 9 || message.includes("requires an index")) {
        try {
          let snapshot: FirebaseFirestore.QuerySnapshot;

          if (isClient && clientId) {
            snapshot = await collection.where("clientId", "==", clientId).limit(fallbackLimit).get();
          } else if (sellerId && clientId) {
            snapshot = await collection.where("clientId", "==", clientId).limit(fallbackLimit).get();
          } else if (sellerId) {
            snapshot = await collection.where("sellerId", "==", sellerId).limit(fallbackLimit).get();
          } else if (clientId) {
            snapshot = await collection.where("clientId", "==", clientId).limit(fallbackLimit).get();
          } else {
            snapshot = await collection.limit(fallbackLimit).get();
          }

          const items = snapshot.docs
            .map((doc) => ({ id: doc.id, ...doc.data() } as any))
            .filter((item) => {
              if (sellerId && item.sellerId && item.sellerId !== sellerId) return false;
              return true;
            })
            .sort((a, b) => {
              const aTime = Date.parse(a.createdAt ?? "") || 0;
              const bTime = Date.parse(b.createdAt ?? "") || 0;
              return bTime - aTime;
            })
            .slice(0, limit);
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
  }
);

router.post("/shipments", requireAuth, requireRole(["admin", "seller"]), async (req, res) => {
  const { clientId, code, description, eta, status, photos, documents, sellerId } = req.body ?? {};
  if (!clientId || !code || !eta) {
    return res.status(400).json({ message: "clientId, code and eta are required" });
  }

  const clientDoc = await clientsCollection.doc(clientId).get();
  const ownerSellerIdRaw = clientDoc.exists ? (clientDoc.data() as any)?.sellerId : undefined;
  const ownerSellerId =
    typeof ownerSellerIdRaw === "string" && ownerSellerIdRaw.trim().length > 0
      ? ownerSellerIdRaw.trim()
      : null;
  const isSeller = req.user!.role === "seller";

  if (isSeller && (!ownerSellerId || ownerSellerId !== req.user!.uid)) {
    return res.status(404).json({ message: "Not found" });
  }

  const requestedSellerId =
    typeof sellerId === "string" && sellerId.trim().length > 0 ? sellerId.trim() : null;
  const resolvedSellerId = isSeller ? req.user!.uid : ownerSellerId ?? requestedSellerId;

  const doc = await collection.add({
    clientId,
    ...(resolvedSellerId ? { sellerId: resolvedSellerId } : {}),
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

router.patch(
  "/shipments/:id",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const { id } = req.params;
    const {
      status,
      issueDescription,
      issuePhotos,
      confirmedAt,
      clientId: nextClientId,
      code,
      eta,
      description,
      photos,
      documents,
      sellerId: bodySellerId,
    } = req.body ?? {};

    if (req.user?.role === "client") {
      const existing = await collection.doc(id).get();
      if (!existing.exists) {
        return res.status(404).json({ message: "Not found" });
      }
      const data = existing.data();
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

    const isSeller = req.user?.role === "seller";
    const isAdmin = req.user?.role === "admin";

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }

    const data = existing.data() as any;
    const existingSellerIdRaw = data?.sellerId as string | undefined;
    const existingSellerId =
      typeof existingSellerIdRaw === "string" && existingSellerIdRaw.trim().length > 0
        ? existingSellerIdRaw.trim()
        : null;

    if (isSeller && existingSellerId && existingSellerId !== req.user!.uid) {
      return res.status(404).json({ message: "Not found" });
    }

    if (isSeller && !existingSellerId) {
      const clientId = String(data?.clientId ?? "");
      const clientDoc = clientId ? await clientsCollection.doc(clientId).get() : null;
      const ownerSellerId = clientDoc?.exists ? (clientDoc.data() as any)?.sellerId : undefined;
      if (!ownerSellerId || ownerSellerId !== req.user!.uid) {
        return res.status(404).json({ message: "Not found" });
      }
    }

    let nextOwnerSellerId: string | null = null;
    if (nextClientId) {
      const clientDoc = await clientsCollection.doc(nextClientId).get();
      const ownerSellerIdRaw = clientDoc.exists ? (clientDoc.data() as any)?.sellerId : undefined;
      const ownerSellerId =
        typeof ownerSellerIdRaw === "string" && ownerSellerIdRaw.trim().length > 0
          ? ownerSellerIdRaw.trim()
          : null;

      if (isSeller && (!ownerSellerId || ownerSellerId !== req.user!.uid)) {
        return res.status(404).json({ message: "Not found" });
      }
      nextOwnerSellerId = ownerSellerId;
    }

    const requestedSellerId =
      typeof bodySellerId === "string" && bodySellerId.trim().length > 0
        ? bodySellerId.trim()
        : null;
    const resolvedSellerId = isSeller
      ? req.user!.uid
      : isAdmin
        ? nextOwnerSellerId ?? requestedSellerId ?? existingSellerId ?? null
        : null;

    await docRef.set(
      {
        ...(nextClientId && { clientId: nextClientId }),
        ...(code && { code }),
        ...(eta && { eta }),
        ...(status && { status }),
        ...(description && { description }),
        ...(Array.isArray(photos) && { photos }),
        ...(Array.isArray(documents) && { documents }),
        ...(resolvedSellerId ? { sellerId: resolvedSellerId } : {}),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return res.json({ id });
  }
);

router.delete(
  "/shipments/:id",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const { id } = req.params;
    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }

    if (req.user?.role === "seller") {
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
    }

    await docRef.delete();
    res.status(204).send();
  }
);

export default router;
