import { Router } from "express";
import crypto from "crypto";
import { firestore, firebaseAuth } from "../config/firebase";
import { env } from "../config/env";
import { requireAuth, requireRole } from "../middleware/auth";
import { buildAbsoluteUrl, resolvePublicBaseUrls } from "../lib/public-base-url";

const router = Router();
const collection = firestore.collection("invites");

const generateToken = () => crypto.randomBytes(24).toString("hex");

const buildInviteLink = (baseUrl: string, token: string) =>
  `${buildAbsoluteUrl(baseUrl, "/cadastro/cliente")}?token=${token}`;

const resolveInviteBaseUrls = (req: Parameters<typeof resolvePublicBaseUrls>[1]) =>
  resolvePublicBaseUrls(env.inviteBaseUrls, req);

const buildInviteLinks = (baseUrls: string[], token: string) =>
  Array.from(new Set(baseUrls.map((baseUrl) => buildInviteLink(baseUrl, token))));

router.get("/invites", requireAuth, requireRole(["admin", "seller"]), async (req, res) => {
  const requestedSellerId =
    typeof req.query.sellerId === "string" && req.query.sellerId.trim()
      ? req.query.sellerId.trim()
      : null;
  const sellerId = req.user!.role === "seller" ? req.user!.uid : requestedSellerId;

  const baseUrls = resolveInviteBaseUrls(req);
  const [snapshot, legacySnapshot] = sellerId
    ? await Promise.all([
        collection.where("sellerId", "==", sellerId).limit(100).get(),
        // Backward-compat: older invites used `createdBy` only.
        collection.where("createdBy", "==", sellerId).limit(100).get(),
      ])
    : await Promise.all([
        collection.limit(200).get(),
        collection.limit(0).get(),
      ]);

  const merged = new Map<string, Record<string, unknown>>();
  snapshot.docs.forEach((doc) => merged.set(doc.id, { id: doc.id, ...doc.data() }));
  legacySnapshot.docs.forEach((doc) => merged.set(doc.id, { id: doc.id, ...doc.data() }));

  const items = Array.from(merged.values())
    .sort((a, b) => {
      const aTime = Date.parse(String(a.createdAt ?? "")) || 0;
      const bTime = Date.parse(String(b.createdAt ?? "")) || 0;
      return bTime - aTime;
    })
    .slice(0, 50)
    .map((item) => {
      const token = typeof item.token === "string" ? item.token : "";
      const links = token ? buildInviteLinks(baseUrls, token) : [];
      return {
        ...item,
        link: links[0] ?? null,
        links,
      };
    });

  res.json({ items });
});

router.post("/invites", requireAuth, requireRole(["admin", "seller"]), async (req, res) => {
  const {
    email,
    responsavel,
    razaoSocial,
    cnpj,
    endereco,
    telefone,
    expiresInHours,
    company,
    city,
    phone,
    notes,
    name,
    sellerId,
  } = req.body ?? {};

  const responsavelValue = responsavel ?? name ?? "";
  const razaoSocialValue = razaoSocial ?? company ?? "";
  const telefoneValue = telefone ?? phone ?? "";
  const enderecoValue = endereco ?? city ?? "";
  const cnpjValue = cnpj ?? "";

  const token = generateToken();
  const ttl = Number(expiresInHours ?? 48);
  const now = Date.now();
  const expiresMs = now + ttl * 60 * 60 * 1000;
  const expiresAt = new Date(expiresMs).toISOString();
  const purgeAt = new Date(expiresMs + 24 * 60 * 60 * 1000);

  const ownerSellerId =
    req.user?.role === "seller"
      ? req.user.uid
      : typeof sellerId === "string" && sellerId.trim().length > 0
        ? sellerId.trim()
        : null;

  const doc = await collection.add({
    email: email ?? "",
    responsavel: responsavelValue,
    razaoSocial: razaoSocialValue,
    cnpj: cnpjValue,
    endereco: enderecoValue,
    telefone: telefoneValue,
    name: responsavelValue,
    company: razaoSocialValue,
    city: enderecoValue,
    phone: telefoneValue,
    notes: notes ?? "",
    token,
    role: "client",
    status: "active",
    sellerId: ownerSellerId,
    createdBy: req.user?.uid ?? null,
    createdAt: new Date(now).toISOString(),
    expiresAt,
    openedAt: null,
    purgeAt,
  });

  const links = buildInviteLinks(resolveInviteBaseUrls(req), token);
  const link = links[0] ?? null;

  res.status(201).json({
    id: doc.id,
    token,
    expiresAt,
    link,
    links,
  });
});

// Public endpoint used by the invite landing page to track if a link was opened.
router.post("/invites/open", async (req, res) => {
  const { token } = req.body ?? {};
  if (!token) {
    return res.status(400).json({ message: "token is required" });
  }

  const snapshot = await collection.where("token", "==", token).limit(1).get();
  if (snapshot.empty) {
    return res.status(404).json({ message: "Invite not found" });
  }

  const inviteDoc = snapshot.docs[0];
  const invite = inviteDoc.data() as { status?: string; expiresAt?: string; openedAt?: string | null };

  if (invite.status && invite.status !== "active") {
    return res.json({ ok: true, status: invite.status });
  }

  if (invite.expiresAt && new Date(invite.expiresAt).getTime() < Date.now()) {
    await inviteDoc.ref.update({
      status: "expired",
      expiredAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return res.status(410).json({ message: "Invite expired" });
  }

  if (!invite.openedAt) {
    await inviteDoc.ref.update({
      openedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  res.json({ ok: true, status: "active" });
});

router.post("/invites/link", requireAuth, requireRole(["admin", "seller"]), async (req, res) => {
  const { token } = req.body ?? {};
  if (!token) {
    return res.status(400).json({ message: "token is required" });
  }

  const snapshot = await collection.where("token", "==", token).limit(1).get();
  if (snapshot.empty) {
    return res.status(404).json({ message: "Invite not found" });
  }

  const inviteDoc = snapshot.docs[0];
  const invite = inviteDoc.data() as { sellerId?: string | null; createdBy?: string | null };
  const owner = invite.sellerId ?? invite.createdBy ?? null;

  if (req.user?.role !== "admin" && (!owner || owner !== req.user?.uid)) {
    return res.status(404).json({ message: "Invite not found" });
  }

  const links = buildInviteLinks(resolveInviteBaseUrls(req), token);
  res.json({
    link: links[0] ?? null,
    links,
  });
});

router.post("/invites/accept", requireAuth, async (req, res) => {
  const { token } = req.body ?? {};
  if (!token) {
    return res.status(400).json({ message: "token is required" });
  }

  // Avoid composite indexes in production by querying by token only and validating status in code.
  const snapshot = await collection.where("token", "==", token).limit(1).get();

  if (snapshot.empty) {
    return res.status(404).json({ message: "Invite not found" });
  }

  const inviteDoc = snapshot.docs[0];
  const invite = inviteDoc.data() as {
    email: string;
    expiresAt: string;
    status?: string;
    sellerId?: string | null;
    createdBy?: string | null;
    responsavel?: string;
    razaoSocial?: string;
    cnpj?: string;
    endereco?: string;
    telefone?: string;
    company?: string;
    city?: string;
    phone?: string;
    notes?: string;
  };

  if (invite.status && invite.status !== "active") {
    return res.status(410).json({ message: "Invite not active" });
  }

  const responsavelValue = invite.responsavel ?? inviteDoc.get("name") ?? "";
  const razaoSocialValue = invite.razaoSocial ?? invite.company ?? "";
  const cnpjValue = invite.cnpj ?? "";
  const enderecoValue = invite.endereco ?? invite.city ?? "";
  const telefoneValue = invite.telefone ?? invite.phone ?? "";

  if (new Date(invite.expiresAt).getTime() < Date.now()) {
    await inviteDoc.ref.update({
      status: "expired",
      expiredAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return res.status(410).json({ message: "Invite expired" });
  }

  if (req.user?.email && invite.email) {
    if (req.user.email.toLowerCase() !== invite.email.toLowerCase()) {
      return res.status(403).json({ message: "Invite does not match user" });
    }
  }

  const sellerId = invite.sellerId ?? invite.createdBy ?? null;

  await firebaseAuth.setCustomUserClaims(req.user!.uid, { role: "client" });

  await firestore.collection("clients").doc(req.user!.uid).set(
    {
      responsavel: responsavelValue,
      razaoSocial: razaoSocialValue,
      cnpj: cnpjValue,
      endereco: enderecoValue,
      telefone: telefoneValue,
      name: responsavelValue,
      company: razaoSocialValue,
      city: enderecoValue,
      phone: telefoneValue,
      email: invite.email ?? req.user?.email ?? "",
      sellerId,
      notes: invite.notes ?? "",
      status: "Ativo",
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );

  await inviteDoc.ref.update({
    status: "used",
    usedAt: new Date().toISOString(),
    purgeAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    usedBy: req.user!.uid,
    openedAt: inviteDoc.get("openedAt") ?? new Date().toISOString(),
  });

  res.json({ ok: true });
});

router.delete(
  "/invites/:id",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const { id } = req.params;
    const doc = await collection.doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({ message: "Invite not found" });
    }

    const invite = doc.data() as { sellerId?: string | null; createdBy?: string | null } | undefined;
    const owner = invite?.sellerId ?? invite?.createdBy ?? null;
    if (req.user?.role !== "admin" && (!owner || owner !== req.user?.uid)) {
      return res.status(404).json({ message: "Invite not found" });
    }
    await doc.ref.delete();
    res.status(204).send();
  }
);

export default router;
