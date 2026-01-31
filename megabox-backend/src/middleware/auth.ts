import { NextFunction, Request, Response } from "express";
import { firebaseAuth } from "../config/firebase";

declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email: string | null;
        role: "admin" | "partner" | "unknown";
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
    const role =
      (decoded.role as "admin" | "partner" | undefined) ?? "unknown";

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

export const requireRole = (roles: Array<"admin" | "partner">) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    return next();
  };
};
