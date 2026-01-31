import { Router } from "express";
import { firebaseAuth } from "../config/firebase";
import { env } from "../config/env";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

const isBootstrapAdmin = (email?: string | null) => {
  if (!email) return false;
  return env.adminEmails.includes(email.toLowerCase());
};

router.get("/admin/me", requireAuth, async (req, res) => {
  res.json({
    uid: req.user?.uid,
    email: req.user?.email,
    role: req.user?.role ?? "unknown",
    bootstrap: isBootstrapAdmin(req.user?.email ?? null),
  });
});

router.post("/admin/role", requireAuth, async (req, res) => {
  const { uid, email, role } = req.body ?? {};

  const allowed =
    req.user?.role === "admin" || isBootstrapAdmin(req.user?.email ?? null);

  if (!allowed) {
    return res.status(403).json({ message: "Forbidden" });
  }

  if (!role || !["admin", "partner"].includes(role)) {
    return res.status(400).json({ message: "Invalid role" });
  }

  let user;
  if (uid) {
    user = await firebaseAuth.getUser(uid);
  } else if (email) {
    user = await firebaseAuth.getUserByEmail(email);
  } else {
    return res.status(400).json({ message: "uid or email is required" });
  }

  await firebaseAuth.setCustomUserClaims(user.uid, { role });

  res.json({ uid: user.uid, email: user.email, role });
});

router.post("/admin/bootstrap", requireAuth, async (req, res) => {
  if (!isBootstrapAdmin(req.user?.email ?? null)) {
    return res.status(403).json({ message: "Forbidden" });
  }

  await firebaseAuth.setCustomUserClaims(req.user!.uid, { role: "admin" });

  res.json({ ok: true });
});

router.post(
  "/admin/partners",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const { uid, email } = req.body ?? {};
    if (!uid || !email) {
      return res.status(400).json({ message: "uid and email are required" });
    }

    await firebaseAuth.setCustomUserClaims(uid, { role: "partner" });

    res.json({ uid, email, role: "partner" });
  }
);

export default router;
