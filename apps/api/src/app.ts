import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { router } from "./routes/index.js";
import { ApiError } from "./utils/errors.js";
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: process.env.WEB_ORIGIN || "http://localhost:3000",
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "64kb" }));
  app.use(cookieParser());
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many requests. Please wait a minute." },
    }),
  );
  app.use("/api", (req, res, next) => {
    const origin = req.get("origin");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      origin &&
      origin !== (process.env.WEB_ORIGIN || "http://localhost:3000")
    ) {
      res.status(403).json({ error: "Request origin is not allowed" });
      return;
    }
    next();
  });
  app.get("/api/health", (_req, res) =>
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
      status: mongoose.connection.readyState === 1 ? "ready" : "unavailable",
      service: "profitlens-api",
    }),
  );
  app.use("/api", router);
  app.use((_req, res) => {
    res.status(404).json({ error: "Endpoint not found" });
  });
  app.use(
    (
      error: any,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: "Please check your input",
          details: error.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
        });
        return;
      }
      if (error instanceof ApiError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      if (error.code === 11000) {
        res
          .status(409)
          .json({ error: "A record with these unique details already exists" });
        return;
      }
      if (
        error.name === "ValidationError" ||
        error.name === "CastError" ||
        error.type === "entity.parse.failed"
      ) {
        res.status(400).json({ error: "Invalid record data" });
        return;
      }
      if (error.type === "entity.too.large") {
        res.status(413).json({ error: "Request is too large" });
        return;
      }
      console.error("Request failed:", error.message);
      res
        .status(500)
        .json({ error: "An unexpected error occurred. Please try again." });
    },
  );
  return app;
}
