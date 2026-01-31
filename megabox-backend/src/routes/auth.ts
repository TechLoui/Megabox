import { Router } from "express";
import { firestore, firebaseAuth } from "../config/firebase";
import { requireAuth } from "../middleware/auth";

const router = Router();
const invitesCollection = firestore.collection("invites");
const partnersCollection = firestore.collection("partners");

router.post("/auth/register", requireAuth, async (req, res) => {
  const { token, name, phone, company, city } = req.body ?? {};
  if (!token) {
    return res.status(400).json({ message: "token is required" });
  }

  const snapshot = await invitesCollection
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

  await partnersCollection.doc(req.user!.uid).set(
    {
      name: name ?? inviteDoc.get("name") ?? "",
      email: invite.email ?? req.user?.email ?? "",
      phone: phone ?? "",
      company: company ?? "",
      city: city ?? "",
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
