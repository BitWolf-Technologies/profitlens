import mongoose from "mongoose";
export async function connectDatabase() {
  if (!process.env.MONGODB_URI)
    throw new Error("MONGODB_URI is required (replica set or Atlas)");
  mongoose.set("transactionAsyncLocalStorage", true);
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    autoIndex: false,
  });
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid")
    throw new Error(
      "ProfitLens requires a MongoDB replica set for transactional integrity",
    );
}
