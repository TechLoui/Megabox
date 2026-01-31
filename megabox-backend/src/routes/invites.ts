import { Router } from "express";
import crypto from "crypto";
import { firestore, firebaseAuth } from "../config/firebase";
import { env } from "../config/env";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("invites");

const generateToken = () => crypto.randomBytes(24).toString("hex");

const resolveBaseUrl = (req: { protocol: string; get: (name: string) => string | undefined }) => {
  if (env.inviteBaseUrl) return env.inviteBaseUrl;
  const host = req.get("host") ?? "";
  return `${req.protocol}://${host}`;
};

const buildInviteLink = (baseUrl: string, token: string) =>
  `${baseUrl.replace(/\/$/, "")}/cadastro?token=${token}`;

router.get("/invites", requireAuth, requireRole(["admin"]), async (_req, res) => {
  const snapshot = await collection.orderBy("createdAt", "desc").limit(50).get();
  const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  res.json({ items });
});

router.post("/invites", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { email, name, expiresInHours } = req.body ?? {};
  if (!email) {
    return res.status(400).json({ message: "email is required" });
  }

  const token = generateToken();
  const ttl = Number(expiresInHours ?? 48);
  const now = Date.now();
  const expiresAt = new Date(now + ttl * 60 * 60 * 1000).toISOString();

  const doc = await collection.add({
    email,
    name: name ?? "",
    token,
    role: "partner",
    status: "active",
    createdBy: req.user?.uid ?? null,
    createdAt: new Date(now).toISOString(),
    expiresAt,
  });

  const baseUrl = resolveBaseUrl(req);
  const link = buildInviteLink(baseUrl, token);

  res.status(201).json({
    id: doc.id,
    token,
    expiresAt,
    link,
  });
});

router.post("/invites/link", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { token } = req.body ?? {};
  if (!token) {
    return res.status(400).json({ message: "token is required" });
  }
  const baseUrl = resolveBaseUrl(req);
  res.json({ link: buildInviteLink(baseUrl, token) });
});

router.post("/invites/accept", requireAuth, async (req, res) => {
  const { token } = req.body ?? {};
  if (!token) {
    return res.status(400).json({ message: "token is required" });
  }

  const snapshot = await collection
    .where("token", "==", token)
    .where("status", "==", "active")
    .limit(1)
    .get();

  if (snapshot.empty) {
    return res.status(404).json({ message: "Invite not found" });
  }

  const inviteDoc = snapshot.docs[0];
  const invite = inviteDoc.data() as {
    email: string;
    expiresAt: string;
  };

  if (new Date(invite.expiresAt).getTime() < Date.now()) {
    await inviteDoc.ref.update({
      status: "expired",
      updatedAt: new Date().toISOString(),
    });
    return res.status(410).json({ message: "Invite expired" });
  }

  if (req.user?.email && invite.email) {
    if (req.user.email.toLowerCase() !== invite.email.toLowerCase()) {
      return res.status(403).json({ message: "Invite does not match user" });
    }
  }

  await firebaseAuth.setCustomUserClaims(req.user!.uid, { role: "partner" });

  await firestore.collection("partners").doc(req.user!.uid).set(
    {
      name: inviteDoc.get("name") ?? "",
      email: invite.email ?? req.user?.email ?? "",
      status: "Ativo",
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );

  await inviteDoc.ref.update({
    status: "used",
    usedAt: new Date().toISOString(),
    usedBy: req.user!.uid,
  });

  res.json({ ok: true });
});

export default router;
