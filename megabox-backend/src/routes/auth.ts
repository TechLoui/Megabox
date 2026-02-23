import { Router } from "express";
import { firestore, firebaseAuth } from "../config/firebase";
import { requireAuth } from "../middleware/auth";

const router = Router();
const invitesCollection = firestore.collection("invites");
const clientsCollection = firestore.collection("clients");

router.post("/auth/register", requireAuth, async (req, res) => {
  const { token, responsavel, razaoSocial, cnpj, endereco, telefone } = req.body ?? {};
  if (!token) {
    return res.status(400).json({ message: "token is required" });
  }

  // Avoid composite indexes in production by querying by token only and validating status in code.
  const snapshot = await invitesCollection.where("token", "==", token).limit(1).get();

  if (snapshot.empty) {
    return res.status(404).json({ message: "Invite not found" });
  }

  const inviteDoc = snapshot.docs[0];
  const invite = inviteDoc.data() as {
    email?: string;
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

  const responsavelValue = responsavel ?? invite.responsavel ?? inviteDoc.get("name") ?? "";
  const razaoSocialValue = razaoSocial ?? invite.razaoSocial ?? invite.company ?? "";
  const cnpjValue = cnpj ?? invite.cnpj ?? "";
  const enderecoValue = endereco ?? invite.endereco ?? invite.city ?? "";
  const telefoneValue = telefone ?? invite.telefone ?? invite.phone ?? "";

  if (
    !responsavelValue ||
    !razaoSocialValue ||
    !cnpjValue ||
    !enderecoValue ||
    !telefoneValue
  ) {
    return res.status(400).json({
      message:
        "responsavel, razaoSocial, cnpj, endereco and telefone are required",
    });
  }

  if (new Date(invite.expiresAt).getTime() < Date.now()) {
    await inviteDoc.ref.update({
      status: "expired",
      updatedAt: new Date().toISOString(),
    });
    return res.status(410).json({ message: "Invite expired" });
  }

  const inviteEmail = (invite.email ?? "").trim();
  const userEmail = (req.user?.email ?? "").trim();
  const resolvedEmail = inviteEmail || userEmail || "";

  if (userEmail && inviteEmail) {
    if (userEmail.toLowerCase() !== inviteEmail.toLowerCase()) {
      return res.status(403).json({ message: "Invite does not match user" });
    }
  }

  const sellerId = invite.sellerId ?? invite.createdBy ?? null;
  const branchName =
    (invite as any).branchName ??
    invite.razaoSocial ??
    invite.company ??
    "Matriz";

  await firebaseAuth.setCustomUserClaims(req.user!.uid, { role: "client" });

  await clientsCollection.doc(req.user!.uid).set(
    {
      responsavel: responsavelValue,
      razaoSocial: razaoSocialValue,
      cnpj: cnpjValue,
      endereco: enderecoValue,
      telefone: telefoneValue,
      email: resolvedEmail,
      sellerId,
      accountId: req.user!.uid,
      branchName,
      isMainBranch: true,
      notes: invite.notes ?? "",
      status: "Ativo",
      name: responsavelValue,
      company: razaoSocialValue,
      phone: telefoneValue,
      city: enderecoValue,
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

export default router;
