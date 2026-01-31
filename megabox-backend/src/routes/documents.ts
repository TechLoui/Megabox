import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("documents");

router.get("/documents", requireAuth, async (req, res) => {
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

router.post("/documents", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { partnerId, name, type, description, url } = req.body ?? {};
  if (!partnerId || !name || !url) {
    return res
      .status(400)
      .json({ message: "partnerId, name and url are required" });
  }

  const doc = await collection.add({
    partnerId,
    name,
    type: type ?? "",
    description: description ?? "",
    url,
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: doc.id });
});

export default router;
