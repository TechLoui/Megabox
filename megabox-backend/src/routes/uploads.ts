import { Router } from "express";
import { storage } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

router.post(
  "/uploads/signed-url",
  requireAuth,
  requireRole(["admin", "partner"]),
  async (req, res) => {
    const { path, contentType, filename } = req.body ?? {};
    const safeName = filename ?? "file";
    const basePath =
      path ?? `${req.user?.role}/${req.user?.uid}/${Date.now()}-${safeName}`;

    const file = storage.file(basePath);

    const [url] = await file.getSignedUrl({
      version: "v4",
      action: "write",
      expires: Date.now() + 15 * 60 * 1000,
      contentType: contentType ?? "application/octet-stream",
    });

    res.json({
      path: basePath,
      url,
      method: "PUT",
    });
  }
);

export default router;
