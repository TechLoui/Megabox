import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  assignUserRole,
  bootstrapSeller,
  countAdmins,
  getSellerBootstrapState,
  getSellerByIdentity,
  listSellers,
} from "../services/seller-access";

const router = Router();

router.get("/seller/me", requireAuth, async (req, res) => {
  const user = req.user!;
  const bootstrapState = await getSellerBootstrapState({
    uid: user.uid,
    currentRole: user.role,
  });

  res.json({
    uid: user.uid,
    email: user.email,
    role: user.role,
    bootstrapState,
    canBootstrap: bootstrapState !== "client-locked" && bootstrapState !== "bootstrap-closed",
  });
});

router.post("/seller/bootstrap", requireAuth, async (req, res) => {
  const user = req.user!;
  const result = await bootstrapSeller({
    uid: user.uid,
    email: user.email,
    currentRole: user.role,
  });

  if (!result.ok) {
    return res.status(403).json({ message: "Forbidden" });
  }

  res.json({ ok: true, status: result.status });
});

router.post(
  "/seller/users/role",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const { uid, email, role } = req.body ?? {};

    if (!role || !["admin", "seller", "client"].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    let user;
    try {
      user = await getSellerByIdentity({ uid, email });
    } catch (error: any) {
      if (error?.message === "uid or email is required") {
        return res.status(400).json({ message: "uid or email is required" });
      }
      throw error;
    }

    if (user.uid === req.user!.uid && role !== "admin") {
      return res.status(400).json({ message: "Cannot demote current admin" });
    }

    if ((role === "seller" || role === "client") && (user.customClaims?.role as string) === "admin") {
      const admins = await countAdmins();
      if (admins <= 1) {
        return res.status(400).json({ message: "Cannot remove last admin" });
      }
    }

    await assignUserRole({
      uid: user.uid,
      email: user.email ?? null,
      role,
      assignedBy: req.user!.uid,
    });

    res.json({ uid: user.uid, email: user.email, role });
  }
);

router.get(
  "/seller/users",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const limitRaw = Number((req.query.limit as string) ?? 200);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 200;

    const sellers = await listSellers({ limit });
    res.json({ sellers });
  }
);

export default router;
