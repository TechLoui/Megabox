import { NextFunction, Request, Response } from "express";
import { firebaseAuth } from "../config/firebase";

declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email: string | null;
        role: "admin" | "seller" | "client" | "unknown";
        bubbleManaged?: boolean;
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
    let role: "admin" | "seller" | "client" | "unknown" = "unknown";

    if (rawRole === "admin" || rawRole === "seller" || rawRole === "client") {
      role = rawRole;
    } else if (rawRole === "partner") {
      // Legacy: partner is now treated as client.
      role = "client";
    }

    req.user = {
      uid: decoded.uid,
      email: decoded.email ?? null,
      role,
      ...(decoded.bubbleManaged === true ? { bubbleManaged: true } : {}),
    };

    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid auth token" });
  }
};

export const requireRole = (roles: Array<"admin" | "seller" | "client">) => {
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
