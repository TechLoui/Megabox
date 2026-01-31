import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("partners");

router.get("/partners", requireAuth, requireRole(["admin"]), async (_req, res) => {
  const snapshot = await collection.orderBy("createdAt", "desc").limit(50).get();
  const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  res.json({ items });
});

router.post("/partners", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { uid, name, email, city, status, phone, company } = req.body ?? {};
  if (!uid || !name || !email) {
    return res
      .status(400)
      .json({ message: "uid, name and email are required" });
  }

  await collection.doc(uid).set(
    {
      name,
      email,
      city: city ?? "",
      company: company ?? "",
      phone: phone ?? "",
      status: status ?? "Ativo",
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );

  res.status(201).json({ id: uid });
});

router.get("/partners/me", requireAuth, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const doc = await collection.doc(req.user.uid).get();
  if (!doc.exists) {
    return res.status(404).json({ message: "Not found" });
  }
  res.json({ id: doc.id, ...doc.data() });
});

router.get("/partners/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  if (req.user?.role === "partner" && req.user.uid !== id) {
    return res.status(403).json({ message: "Forbidden" });
  }

  const doc = await collection.doc(id).get();
  if (!doc.exists) {
    return res.status(404).json({ message: "Not found" });
  }

  res.json({ id: doc.id, ...doc.data() });
});

router.patch(
  "/partners/:id",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const { id } = req.params;
    const { name, email, city, status, phone, company, notes } = req.body ?? {};

    await collection.doc(id).set(
      {
        ...(name && { name }),
        ...(email && { email }),
        ...(city && { city }),
        ...(status && { status }),
        ...(phone && { phone }),
        ...(company && { company }),
        ...(notes && { notes }),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    res.json({ id });
  }
);

export default router;
