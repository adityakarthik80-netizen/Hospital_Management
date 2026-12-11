import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  phone: { type: String, required: true, unique: true, sparse: true, trim: true },
  role: { type: String, enum: ["patient", "doctor", "receptionist"], required: true },
  status: { type: String, enum: ["active", "pending", "rejected"], default: "active" },
}, { timestamps: true });

export default mongoose.model("User", userSchema);
