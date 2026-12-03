import mongoose from "mongoose";
import { connectDatabase } from "./connection.js";
import { migrate } from "./migrate.js";
import { cleanupExpired, seedWorkspace, demoEmails } from "./seed.js";
await connectDatabase();
try {
  await migrate();
  if (process.argv[2] === "seed") {
    const { workspace } = await seedWorkspace();
    console.log("Seeded workspace:", String(workspace._id));
    console.log("Demo users:", demoEmails);
    console.log("Use DEMO_PASSWORD from your environment.");
  }
  if (process.argv[2] === "cleanup") await cleanupExpired();
} finally {
  await mongoose.disconnect();
}
