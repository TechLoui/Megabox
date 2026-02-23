import { Router } from "express";
import { firebaseAuth } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  assignUserRole,
  bootstrapAdmin,
  countAdmins,
  getAdminBootstrapState,
  getSellerByIdentity,
  type UserRole,
} from "../services/seller-access";

const router = Router();

const normalizeRole = (rawRole: unknown): UserRole | "unknown" => {
  if (rawRole === "admin" || rawRole === "seller" || rawRole === "client") {
    return rawRole;
  }
  if (rawRole === "partner") {
    return "client";
  }
  return "unknown";
};

const mapUser = (user: Awaited<ReturnType<typeof firebaseAuth.getUser>>) => ({
  uid: user.uid,
  email: user.email ?? "",
  displayName: user.displayName ?? "",
  disabled: Boolean(user.disabled),
  role: normalizeRole(user.customClaims?.role),
  createdAt: user.metadata.creationTime ?? "",
  lastSignInAt: user.metadata.lastSignInTime ?? "",
});

const parseRole = (value: unknown): UserRole | null => {
  if (value === "admin" || value === "seller" || value === "client") {
    return value;
  }
  return null;
};

const ensureCanUpdateRole = async (params: {
  currentRole: UserRole | "unknown";
  nextRole: UserRole;
  targetUid: string;
  currentUid: string;
}) => {
  const { currentRole, nextRole, targetUid, currentUid } = params;
  if (targetUid === currentUid && nextRole !== "admin") {
    throw new Error("Cannot demote current admin");
  }

  if (currentRole === "admin" && nextRole !== "admin") {
    const admins = await countAdmins();
    if (admins <= 1) {
      throw new Error("Cannot remove last admin");
    }
  }
};

router.get("/admin/me", requireAuth, async (req, res) => {
  const user = req.user!;
  const bootstrapState = await getAdminBootstrapState({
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

router.post("/admin/bootstrap", requireAuth, async (req, res) => {
  const user = req.user!;
  const result = await bootstrapAdmin({
    uid: user.uid,
    email: user.email,
    currentRole: user.role,
  });

  if (!result.ok) {
    return res.status(403).json({ message: "Forbidden" });
  }

  res.json({ ok: true, status: result.status });
});

router.get("/admin/users", requireAuth, requireRole(["admin"]), async (req, res) => {
  const limitRaw = Number((req.query.limit as string) ?? 200);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 1000) : 200;
  const pageToken = typeof req.query.pageToken === "string" ? req.query.pageToken : undefined;
  const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

  const listed = await firebaseAuth.listUsers(limit, pageToken);
  const users = listed.users
    .map(mapUser)
    .filter((user) => {
      if (!search) return true;
      const haystack = `${user.email} ${user.displayName} ${user.uid} ${user.role}`.toLowerCase();
      return haystack.includes(search);
    });

  res.json({
    users,
    nextPageToken: listed.pageToken ?? null,
  });
});

router.post("/admin/users", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { email, password, displayName, role, disabled } = req.body ?? {};
  const parsedRole = parseRole(role ?? "seller");

  if (!email || typeof email !== "string") {
    return res.status(400).json({ message: "email is required" });
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    return res.status(400).json({ message: "password must have at least 6 chars" });
  }
  if (!parsedRole) {
    return res.status(400).json({ message: "Invalid role" });
  }

  const created = await firebaseAuth.createUser({
    email,
    password,
    displayName: typeof displayName === "string" ? displayName : undefined,
    disabled: Boolean(disabled),
  });

  await assignUserRole({
    uid: created.uid,
    email: created.email ?? email,
    role: parsedRole,
    assignedBy: req.user!.uid,
  });

  const fresh = await firebaseAuth.getUser(created.uid);
  res.status(201).json(mapUser(fresh));
});

router.patch("/admin/users/:uid", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { uid } = req.params;
  const { email, password, displayName, role, disabled } = req.body ?? {};

  const current = await firebaseAuth.getUser(uid);
  const currentRole = normalizeRole(current.customClaims?.role);
  const parsedRole = typeof role === "undefined" ? null : parseRole(role);
  const hasRoleUpdate = parsedRole !== null;

  if (typeof role !== "undefined" && !parsedRole) {
    return res.status(400).json({ message: "Invalid role" });
  }

  if (uid === req.user!.uid && disabled === true) {
    return res.status(400).json({ message: "Cannot disable current admin" });
  }

  if (hasRoleUpdate) {
    await ensureCanUpdateRole({
      currentRole,
      nextRole: parsedRole!,
      targetUid: uid,
      currentUid: req.user!.uid,
    });
  }

  const updatePayload: Parameters<typeof firebaseAuth.updateUser>[1] = {};
  if (typeof email === "string" && email.trim()) updatePayload.email = email.trim();
  if (typeof password === "string" && password.length >= 6) updatePayload.password = password;
  if (typeof displayName === "string") updatePayload.displayName = displayName;
  if (typeof disabled === "boolean") updatePayload.disabled = disabled;

  if (Object.keys(updatePayload).length > 0) {
    await firebaseAuth.updateUser(uid, updatePayload);
  }

  if (hasRoleUpdate) {
    const latest = await firebaseAuth.getUser(uid);
    await assignUserRole({
      uid,
      email: latest.email ?? null,
      role: parsedRole!,
      assignedBy: req.user!.uid,
    });
  }

  const fresh = await firebaseAuth.getUser(uid);
  res.json(mapUser(fresh));
});

router.post("/admin/role", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { uid, email, role, disabled } = req.body ?? {};
  const parsedRole = typeof role === "undefined" ? null : parseRole(role);

  if (typeof role !== "undefined" && !parsedRole) {
    return res.status(400).json({ message: "Invalid role" });
  }
  if (typeof role === "undefined" && typeof disabled !== "boolean") {
    return res.status(400).json({ message: "role or disabled is required" });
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

  if (user.uid === req.user!.uid && disabled === true) {
    return res.status(400).json({ message: "Cannot disable current admin" });
  }

  if (parsedRole) {
    await ensureCanUpdateRole({
      currentRole: normalizeRole(user.customClaims?.role),
      nextRole: parsedRole,
      targetUid: user.uid,
      currentUid: req.user!.uid,
    });

    await assignUserRole({
      uid: user.uid,
      email: user.email ?? null,
      role: parsedRole,
      assignedBy: req.user!.uid,
    });
  }

  if (typeof disabled === "boolean") {
    await firebaseAuth.updateUser(user.uid, { disabled });
  }

  const fresh = await firebaseAuth.getUser(user.uid);
  res.json(mapUser(fresh));
});

router.post("/admin/clients", requireAuth, requireRole(["admin"]), async (req, res) => {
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

  await ensureCanUpdateRole({
    currentRole: normalizeRole(user.customClaims?.role),
    nextRole: "client",
    targetUid: user.uid,
    currentUid: req.user!.uid,
  });

  await assignUserRole({
    uid: user.uid,
    email: user.email ?? null,
    role: "client",
    assignedBy: req.user!.uid,
  });

  const fresh = await firebaseAuth.getUser(user.uid);
  res.json(mapUser(fresh));
});

export default router;
