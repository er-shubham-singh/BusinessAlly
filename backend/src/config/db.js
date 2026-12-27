import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDB() {
  mongoose.set("strictQuery", true);
  await mongoose.connect(env.mongodbUri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10000,
  });
  console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
}
