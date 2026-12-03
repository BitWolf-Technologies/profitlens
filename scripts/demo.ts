import { MongoMemoryReplSet } from "mongodb-memory-server";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
await mkdir(".demo/mongo", { recursive: true });
process.env.MONGOMS_DOWNLOAD_DIR = path.resolve(".demo/mongodb");
console.log(
  "Starting a local MongoDB replica set. The first launch may download MongoDB.",
);
const mongo = await MongoMemoryReplSet.create({
  binary: { version: "7.0.24" },
  replSet: { name: "profitlens", count: 1, storageEngine: "wiredTiger" },
  instanceOpts: [{ port: 27019, dbPath: path.resolve(".demo/mongo") }],
});
const uri = mongo.getUri("profitlens");
await writeFile(".demo/mongo-uri", uri);
const env = {
  ...process.env,
  MONGODB_URI: uri,
  SESSION_SECRET: randomBytes(48).toString("hex"),
  DEMO_ENABLED: "true",
  WEB_ORIGIN: "http://127.0.0.1:3000",
  PORT: "4000",
  API_INTERNAL_URL: "http://127.0.0.1:4000",
  NODE_ENV: process.argv.includes("--production")
    ? "production"
    : "development",
};
// Local HTTP preview requires non-secure cookies, even when testing a production web build.
const apiEnv = { ...env, NODE_ENV: "development" };
const api = spawn(
  process.execPath,
  ["--import", "tsx", "apps/api/src/index.ts"],
  { env: apiEnv, stdio: "inherit", windowsHide: true },
);
const web = spawn(
  process.execPath,
  [
    path.resolve("node_modules/next/dist/bin/next"),
    process.argv.includes("--production") ? "start" : "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3000",
  ],
  { cwd: path.resolve("apps/web"), env, stdio: "inherit", windowsHide: true },
);
console.log("ProfitLens local demo: http://127.0.0.1:3000");
let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  api.kill();
  web.kill();
  await mongo.stop({ doCleanup: false });
  process.exit();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
api.on("exit", () => {
  if (!closing) void stop();
});
web.on("exit", () => {
  if (!closing) void stop();
});
