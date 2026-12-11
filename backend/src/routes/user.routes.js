import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
const router = Router();
router.get("/me", authenticate, (req, res) => {
  res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, phone: req.user.phone, role: req.user.role, status: req.user.status } });
});
export default router;
