import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("documents");

router.get("/documents", requireAuth, async (req, res) => {
  const clientId =
    req.user?.role === "client" ? req.user.uid : (req.query.clientId as string | undefined);

  let query = collection.orderBy("createdAt", "desc");
  if (clientId) {
    query = query.where("clientId", "==", clientId);
  }

  const snapshot = await query.limit(100).get();
  const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  res.json({ items });
});

router.post("/documents", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { clientId, name, type, description, url, storagePath } = req.body ?? {};
  if (!clientId || !name || (!url && !storagePath)) {
    return res
      .status(400)
      .json({ message: "clientId, name and url or storagePath are required" });
  }

  const doc = await collection.add({
    clientId,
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
  requireRole(["admin"]),
  async (req, res) => {
    const { id } = req.params;
    const { clientId, name, type, description, url, storagePath } = req.body ?? {};

    await collection.doc(id).set(
      {
        ...(clientId && { clientId }),
        ...(name && { name }),
        ...(type && { type }),
        ...(description && { description }),
        ...(url && { url }),
        ...(storagePath && { storagePath }),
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
  requireRole(["admin"]),
  async (req, res) => {
    const { id } = req.params;
    await collection.doc(id).delete();
    res.status(204).send();
  }
);

export default router;
