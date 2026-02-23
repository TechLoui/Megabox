import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("shipment_statuses");

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const clearExclusiveFlag = async (field: "isInitial" | "isFinal", excludeId?: string) => {
  const snapshot = await collection.where(field, "==", true).get();
  if (snapshot.empty) return;
  const batch = firestore.batch();
  snapshot.docs.forEach((doc) => {
    if (excludeId && doc.id === excludeId) return;
    batch.set(doc.ref, { [field]: false }, { merge: true });
  });
  await batch.commit();
};

router.get(
  "/shipment-statuses",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (_req, res) => {
    const snapshot = await collection.orderBy("name", "asc").get();
    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ items });
  }
);

router.post(
  "/shipment-statuses",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const { name, isInitial, isFinal, color } = req.body ?? {};
    if (!name) {
      return res.status(400).json({ message: "name is required" });
    }

    const trimmed = String(name).trim();
    if (!trimmed) {
      return res.status(400).json({ message: "name is required" });
    }

    const id = slugify(trimmed);
    if (!id) {
      return res.status(400).json({ message: "invalid name" });
    }

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      const initialFlag = typeof isInitial === "boolean" ? isInitial : false;
      const finalFlag = typeof isFinal === "boolean" ? isFinal : false;

      if (initialFlag) {
        await clearExclusiveFlag("isInitial", id);
      }
      if (finalFlag) {
        await clearExclusiveFlag("isFinal", id);
      }

      await docRef.set({
        name: trimmed,
        isInitial: initialFlag,
        isFinal: finalFlag,
        color: color ?? "",
        createdAt: new Date().toISOString(),
      });
    }

    res.status(201).json({
      id,
      name: trimmed,
      isInitial: typeof isInitial === "boolean" ? isInitial : false,
      isFinal: typeof isFinal === "boolean" ? isFinal : false,
      color: color ?? "",
    });
  }
);

router.delete(
  "/shipment-statuses/:id",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const { id } = req.params;
    await collection.doc(id).delete();
    res.status(204).send();
  }
);

router.patch(
  "/shipment-statuses/:id",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const { id } = req.params;
    const { name, isInitial, isFinal, color } = req.body ?? {};
    if (!name) {
      return res.status(400).json({ message: "name is required" });
    }

    const trimmed = String(name).trim();
    if (!trimmed) {
      return res.status(400).json({ message: "name is required" });
    }

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "status not found" });
    }

    const updatePayload: Record<string, unknown> = {
      name: trimmed,
      updatedAt: new Date().toISOString(),
    };

    if (typeof isInitial === "boolean") {
      updatePayload.isInitial = isInitial;
    }
    if (typeof isFinal === "boolean") {
      updatePayload.isFinal = isFinal;
    }
    if (typeof color === "string") {
      updatePayload.color = color;
    }

    if (isInitial === true) {
      await clearExclusiveFlag("isInitial", id);
    }
    if (isFinal === true) {
      await clearExclusiveFlag("isFinal", id);
    }

    await docRef.set(updatePayload, { merge: true });

    res.json({
      id,
      name: trimmed,
      ...(typeof isInitial === "boolean" ? { isInitial } : {}),
      ...(typeof isFinal === "boolean" ? { isFinal } : {}),
      ...(typeof color === "string" ? { color } : {}),
    });
  }
);

export default router;
