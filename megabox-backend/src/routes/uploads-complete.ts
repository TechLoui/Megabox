import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("uploads");

router.post(
  "/uploads/complete",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const { path, contentType, size, relatedType, relatedId, description, tags } =
      req.body ?? {};

    if (!path) {
      return res.status(400).json({ message: "path is required" });
    }

    const doc = await collection.add({
      path,
      contentType: contentType ?? "application/octet-stream",
      size: Number(size ?? 0),
      relatedType: relatedType ?? "",
      relatedId: relatedId ?? "",
      description: description ?? "",
      tags: Array.isArray(tags) ? tags : [],
      ownerId: req.user?.uid ?? "",
      ownerRole: req.user?.role ?? "unknown",
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ id: doc.id });
  }
);

export default router;
