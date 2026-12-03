import { Migration, scopedModels, Workspace } from "../models/index.js";
export async function migrate() {
  if (!(await Migration.exists({ version: 1 }))) {
    for (const model of [Workspace, ...scopedModels])
      await model.createIndexes();
    await Migration.updateOne(
      { version: 1 },
      { $setOnInsert: { appliedAt: new Date() } },
      { upsert: true },
    );
    console.log(
      "Migration 001: tenant, uniqueness, lookup and session expiration indexes applied",
    );
  }
}
