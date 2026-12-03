import { createHmac, randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { Session, User, Workspace, type Role } from "../models/index.js";
import { ensure } from "../utils/errors.js";
export interface Auth {
  workspaceId: string;
  userId: string;
  employeeId?: string;
  role: Role;
  sessionId: string;
  csrf: string;
  demo: boolean;
}
declare module "express-serve-static-core" {
  interface Request {
    auth: Auth;
  }
}
export function hashToken(token: string) {
  return createHmac("sha256", process.env.SESSION_SECRET!)
    .update(token)
    .digest("hex");
}
export const cookieName = "pl_session";
export const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 8 * 60 * 60 * 1000,
});
export async function createSession(res: Response, user: any) {
  const token = randomBytes(32).toString("hex");
  const csrf = randomBytes(24).toString("hex");
  await Session.create({
    workspaceId: user.workspaceId,
    userId: user._id,
    tokenHash: hashToken(token),
    csrf,
    expiresAt: new Date(Date.now() + 8 * 3600000),
  });
  res.cookie(cookieName, token, cookieOptions());
  return {
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      employeeId: user.employeeId,
    },
    workspaceId: user.workspaceId,
    csrf,
    demo: true,
  };
}
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const token = req.cookies[cookieName];
    ensure(
      typeof token === "string" && token.length === 64,
      401,
      "Please sign in to your workspace",
    );
    const session = await Session.findOne({
      tokenHash: hashToken(token),
      expiresAt: { $gt: new Date() },
    }).lean<any>();
    ensure(session, 401, "Your session has expired");
    const user = await User.findOne({
      _id: session.userId,
      workspaceId: session.workspaceId,
    }).lean<any>();
    const workspace = await Workspace.findOne({
      _id: session.workspaceId,
      expiresAt: { $gt: new Date() },
    }).lean<any>();
    ensure(user && workspace, 401, "This demo workspace has expired");
    req.auth = {
      workspaceId: String(session.workspaceId),
      userId: String(user._id),
      employeeId: user.employeeId?.toString(),
      role: user.role,
      sessionId: String(session._id),
      csrf: session.csrf,
      demo: workspace.demo,
    };
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method))
      ensure(
        req.get("x-csrf-token") === session.csrf,
        403,
        "Invalid request token. Refresh and try again.",
      );
    next();
  } catch (error) {
    next(error);
  }
}
export const permit =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      ensure(
        roles.includes(req.auth.role),
        403,
        "Your role cannot perform this action",
      );
      next();
    } catch (e) {
      next(e);
    }
  };
export const scope = (req: Request) => ({ workspaceId: req.auth.workspaceId });
