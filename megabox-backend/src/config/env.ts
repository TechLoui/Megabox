import dotenv from "dotenv";

dotenv.config();

const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing environment variable: ${key}`);
  }
  return value;
};

const normalizePrivateKey = (raw: string) => {
  // Railway UI sometimes ends up with quotes or commas when pasting JSON snippets.
  // Try to extract the PEM block and normalize \n sequences into real newlines.
  let value = raw.trim();

  const beginMarker = "-----BEGIN PRIVATE KEY-----";
  const endMarker = "-----END PRIVATE KEY-----";

  const beginIdx = value.indexOf(beginMarker);
  if (beginIdx >= 0) {
    value = value.slice(beginIdx);
  }

  const endIdx = value.indexOf(endMarker);
  if (endIdx >= 0) {
    value = value.slice(0, endIdx + endMarker.length);
  }

  value = value.replace(/\\n/g, "\n").trim();

  // Ensure trailing newline for PEM parsers.
  if (!value.endsWith("\n")) {
    value += "\n";
  }

  return value;
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 8080),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  inviteBaseUrl: process.env.INVITE_BASE_URL ?? "",
  adminEmails: (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
  firebase: {
    projectId: requireEnv("FIREBASE_PROJECT_ID"),
    clientEmail: requireEnv("FIREBASE_CLIENT_EMAIL"),
    privateKey: normalizePrivateKey(requireEnv("FIREBASE_PRIVATE_KEY")),
    storageBucket: requireEnv("FIREBASE_STORAGE_BUCKET"),
  },
};
