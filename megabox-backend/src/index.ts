import express from "express";
import cors from "cors";
import { env } from "./config/env";
import healthRoutes from "./routes/health";
import clientRoutes from "./routes/clients";
import catalogRoutes from "./routes/catalog";
import documentRoutes from "./routes/documents";
import shipmentRoutes from "./routes/shipments";
import shipmentStatusRoutes from "./routes/shipment-statuses";
import uploadRoutes from "./routes/uploads";
import inviteRoutes from "./routes/invites";
import adminRoutes from "./routes/admin";
import authRoutes from "./routes/auth";
import uploadCompleteRoutes from "./routes/uploads-complete";
import analyticsRoutes from "./routes/analytics";
import { startInviteCleanupJob } from "./jobs/invite-cleanup";

const app = express();

const allowedOrigins = env.corsOrigin === "*"
  ? "*"
  : env.corsOrigin.split(",").map((origin) => origin.trim());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" }));

app.get("/", (_req, res) => {
  res.json({ name: "megabox-backend", status: "running" });
});

app.use("/api", healthRoutes);
app.use("/api", clientRoutes);
app.use("/api", catalogRoutes);
app.use("/api", documentRoutes);
app.use("/api", shipmentRoutes);
app.use("/api", shipmentStatusRoutes);
app.use("/api", uploadRoutes);
app.use("/api", uploadCompleteRoutes);
app.use("/api", inviteRoutes);
app.use("/api", adminRoutes);
app.use("/api", authRoutes);
app.use("/api", analyticsRoutes);

app.listen(env.port, () => {
  console.log(`API listening on port ${env.port}`);
  startInviteCleanupJob();
});
