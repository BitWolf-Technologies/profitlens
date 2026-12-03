import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDatabase } from "./db/connection.js";
import { migrate } from "./db/migrate.js";
import { cleanupExpired } from "./db/seed.js";
if (
  !process.env.SESSION_SECRET ||
  process.env.SESSION_SECRET.length < 32 ||
  process.env.SESSION_SECRET.startsWith("replace-")
)
  throw new Error(
    "Set SESSION_SECRET to a unique random value of at least 32 characters",
  );
await connectDatabase();
await migrate();
await cleanupExpired();
const server = createApp().listen(
  Number(process.env.PORT || 4000),
  "0.0.0.0",
  () => console.log(`ProfitLens API listening on ${process.env.PORT || 4000}`),
);
const timer = setInterval(
  () =>
    cleanupExpired().catch((e) =>
      console.error("Demo cleanup failed:", e.message),
    ),
  3600000,
);
timer.unref();
async function shutdown() {
  clearInterval(timer);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
