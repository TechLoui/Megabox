import "express-async-errors";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors, { CorsOptions } from "cors";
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
import sellerRoutes from "./routes/seller";
import authRoutes from "./routes/auth";
import uploadCompleteRoutes from "./routes/uploads-complete";
import analyticsRoutes from "./routes/analytics";
import { startInviteCleanupJob } from "./jobs/invite-cleanup";
import { createBubbleRouter } from "./integrations/bubble/router";

const app = express();

const resolveFrontendDir = () => {
  const candidateDirs = [
    process.env.FRONTEND_DIST_DIR,
    path.resolve(__dirname, "../../out (front-end)"),
    path.resolve(process.cwd(), "../out (front-end)"),
    path.resolve(process.cwd(), "out (front-end)"),
  ].filter((entry): entry is string => Boolean(entry && entry.trim()));

  for (const candidate of candidateDirs) {
    const absolutePath = path.resolve(candidate);
    const indexFile = path.join(absolutePath, "index.html");
    if (fs.existsSync(indexFile)) {
      return absolutePath;
    }
  }

  return null;
};

const frontendDir = resolveFrontendDir();

const normalizeOrigin = (origin: string) => origin.trim().replace(/\/+$/, "");

const defaultAllowedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://grupomegabox.com",
  "https://www.grupomegabox.com",
  "https://grupomegabox.com.br",
  "https://www.grupomegabox.com.br",
];

const allowedOrigins = env.corsOrigin === "*"
  ? "*"
  : Array.from(
      new Set(
        [...defaultAllowedOrigins, ...env.corsOrigin.split(",")]
          .map(normalizeOrigin)
          .filter(Boolean),
      ),
    );

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins === "*") {
      return callback(null, true);
    }

    const isAllowed = allowedOrigins.includes(normalizeOrigin(origin));

    if (!isAllowed) {
      console.warn(`[cors] blocked origin ${origin}`);
    }

    return callback(null, isAllowed);
  },
  credentials: false,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
// Isolated integration middleware owns its authentication and body limits.
// Existing portal routes and Firebase authentication remain mounted below.
app.use("/api/integrations/bubble/v2", createBubbleRouter());
app.use(express.json({ limit: "10mb" }));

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
app.use("/api", sellerRoutes);
app.use("/api", authRoutes);
app.use("/api", analyticsRoutes);

if (frontendDir) {
  console.log(`[front] serving static files from ${frontendDir}`);
  app.use(express.static(frontendDir));
} else {
  console.warn("[front] static frontend not found. Keeping API-only root route.");
  app.get("/", (_req, res) => {
    res.json({ name: "megabox-backend", status: "running" });
  });
}

// Central error handler (prevents async route rejections from crashing the process).
// `express-async-errors` wires async handler rejections into this middleware.
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = typeof err?.message === "string" ? err.message : "Internal error";
  console.error("[api] unhandled error:", err);
  res.status(500).json({
    message: "Internal server error",
    ...(env.nodeEnv !== "production" && message ? { details: message } : {}),
  });
});

app.listen(env.port, () => {
  console.log(`API listening on port ${env.port}`);
  startInviteCleanupJob();
});
