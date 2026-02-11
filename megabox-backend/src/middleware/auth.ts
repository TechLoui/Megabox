import { NextFunction, Request, Response } from "express";
import { firebaseAuth } from "../config/firebase";

declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email: string | null;
        role: "seller" | "client" | "unknown";
      };
    }
  }
}

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing auth token" });
  }

  const token = authHeader.replace("Bearer ", "");

  try {
    const decoded = await firebaseAuth.verifyIdToken(token);
    const rawRole = decoded.role as string | undefined;
    let role: "seller" | "client" | "unknown" = "unknown";

    if (rawRole === "seller" || rawRole === "client") {
      role = rawRole;
    } else if (rawRole === "admin") {
      // Legacy: admin is now treated as seller.
      role = "seller";
    } else if (rawRole === "partner") {
      // Legacy: partner is now treated as client.
      role = "client";
    }

    req.user = {
      uid: decoded.uid,
      email: decoded.email ?? null,
      role,
    };

    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid auth token" });
  }
};

export const requireRole = (roles: Array<"seller" | "client">) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const { role } = req.user;
    if (role === "unknown" || !roles.includes(role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    return next();
  };
};
