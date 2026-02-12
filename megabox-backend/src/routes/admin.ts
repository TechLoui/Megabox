import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  assignUserRole,
  bootstrapSeller,
  getSellerBootstrapState,
  getSellerByIdentity,
  listSellers,
} from "../services/seller-access";

const router = Router();

router.get("/admin/me", requireAuth, async (req, res) => {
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

router.post("/admin/role", requireAuth, requireRole(["seller"]), async (req, res) => {
  const { uid, email, role } = req.body ?? {};

  if (!role || !["seller", "client"].includes(role)) {
    return res.status(400).json({ message: "Invalid role" });
  }

  let user: Awaited<ReturnType<typeof getSellerByIdentity>>;
  try {
    user = await getSellerByIdentity({ uid, email });
  } catch (error: any) {
    if (error?.message === "uid or email is required") {
      return res.status(400).json({ message: "uid or email is required" });
    }
    throw error;
  }

  if (user.uid === req.user!.uid && role !== "seller") {
    return res.status(400).json({ message: "Cannot demote current seller" });
  }

  await assignUserRole({
    uid: user.uid,
    email: user.email ?? null,
    role,
    assignedBy: req.user!.uid,
  });

  res.json({ uid: user.uid, email: user.email, role });
});

router.post("/admin/bootstrap", requireAuth, async (req, res) => {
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

router.get("/admin/users", requireAuth, requireRole(["seller"]), async (req, res) => {
  const limitRaw = Number((req.query.limit as string) ?? 200);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 200;

  const sellers = await listSellers({ limit });
  res.json({ sellers });
});

router.post(
  "/admin/clients",
  requireAuth,
  requireRole(["seller"]),
  async (req, res) => {
    const { uid, email } = req.body ?? {};
    if (!uid && !email) {
      return res.status(400).json({ message: "uid or email is required" });
    }

    let user: Awaited<ReturnType<typeof getSellerByIdentity>>;
    try {
      user = await getSellerByIdentity({ uid, email });
    } catch (error: any) {
      if (error?.message === "uid or email is required") {
        return res.status(400).json({ message: "uid or email is required" });
      }
      throw error;
    }

    await assignUserRole({
      uid: user.uid,
      email: user.email ?? null,
      role: "client",
      assignedBy: req.user!.uid,
    });

    res.json({ uid: user.uid, email: user.email, role: "client" });
  }
);

export default router;
