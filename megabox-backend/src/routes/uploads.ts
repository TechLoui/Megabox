import { Router } from "express";
import { storage, firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";
import { assertLegacyBubbleFileAccess } from "../integrations/bubble/legacy-files";
import { BubbleError } from "../integrations/bubble/contracts";

const router = Router();
const allowedFile = async (req: any, res: any, objectPath: unknown, action: "read" | "write") => {
  try { await assertLegacyBubbleFileAccess({ db: firestore }, req.user, objectPath, action); return true; }
  catch (error) { if (!(error instanceof BubbleError)) throw error; res.status(error.status).json({ error: error.code, message: error.message }); return false; }
};
router.post(
  "/uploads/direct",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const { data, filename, contentType, path } = req.body ?? {};
    if (!data || !filename) {
      return res.status(400).json({ message: "data and filename are required" });
    }

    const safeName = String(filename);
    const basePath =
      path ?? `${req.user?.role}/${req.user?.uid}/${Date.now()}-${safeName}`;
    if (!(await allowedFile(req, res, basePath, "write"))) return;
    const base64 = String(data).replace(/^data:[^;]+;base64,/, "");
    const buffer = Buffer.from(base64, "base64");

    if (!buffer.length) {
      return res.status(400).json({ message: "invalid file data" });
    }

    await storage.file(basePath).save(buffer, {
      contentType: contentType ?? "application/octet-stream",
      resumable: false,
    });

    res.json({
      path: basePath,
      size: buffer.length,
    });
  }
);

router.post(
  "/uploads/signed-url",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const { path, contentType, filename, action } = req.body ?? {};
    const safeAction = action === "read" ? "read" : "write";
    const safeName = filename ?? "file";
    const basePath =
      path ?? `${req.user?.role}/${req.user?.uid}/${Date.now()}-${safeName}`;

    if (safeAction === "read" && !path) {
      return res.status(400).json({ message: "path is required for read" });
    }

    if (!(await allowedFile(req, res, basePath, safeAction))) return;

    const file = storage.file(basePath);

    const [url] = await file.getSignedUrl({
      version: "v4",
      action: safeAction,
      expires: Date.now() + 15 * 60 * 1000,
      ...(safeAction === "write" && {
        contentType: contentType ?? "application/octet-stream",
      }),
    });

    res.json({
      path: basePath,
      url,
      method: safeAction === "write" ? "PUT" : "GET",
      action: safeAction,
    });
  }
);

export default router;
