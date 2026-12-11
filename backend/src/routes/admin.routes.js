import { Router } from "express";
import User from "../models/User.js";
import { requireAdminKey } from "../middleware/adminKey.js";
const router = Router();
router.use(requireAdminKey);
router.get("/pending", async (_req, res) => {
  const users = await User.find({ role: { $in: ["doctor", "receptionist"] }, status: "pending" }).select("name email phone role status createdAt");
  res.json({ users });
});
router.patch("/users/:id/approve", async (req, res) => {
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: { $in: ["doctor", "receptionist"] }, status: "pending" },
    { status: "active" }, { new: true }
  ).select("name email phone role status");
  if (!user) return res.status(404).json({ message: "Pending staff account not found" });
  res.json({ message: "Staff account approved", user });
});
export default router;
