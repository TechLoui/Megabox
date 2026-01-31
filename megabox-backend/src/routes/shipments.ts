import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("shipments");

router.get("/shipments", requireAuth, async (req, res) => {
  const partnerId =
    req.user?.role === "partner" ? req.user.uid : (req.query.partnerId as string | undefined);

  let query = collection.orderBy("createdAt", "desc");
  if (partnerId) {
    query = query.where("partnerId", "==", partnerId);
  }

  const snapshot = await query.limit(100).get();
  const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  res.json({ items });
});

router.post("/shipments", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { partnerId, code, description, eta, status, photos } = req.body ?? {};
  if (!partnerId || !code || !eta) {
    return res
      .status(400)
      .json({ message: "partnerId, code and eta are required" });
  }

  const doc = await collection.add({
    partnerId,
    code,
    description: description ?? "",
    eta,
    status: status ?? "Em transito",
    photos: Array.isArray(photos) ? photos : [],
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: doc.id });
});

router.patch("/shipments/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  const { status, issueDescription, issuePhotos, confirmedAt } = req.body ?? {};

  if (req.user?.role === "partner") {
    const doc = await collection.doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({ message: "Not found" });
    }
    const data = doc.data();
    if (data?.partnerId !== req.user.uid) {
      return res.status(403).json({ message: "Forbidden" });
    }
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

  res.json({ id });
});

export default router;
