import { Router } from "express";
import { register, login, verifyOtp } from "../controllers/auth.controller.js";
import { getWidgetConfig } from "../services/msg91.js";
const router = Router();
router.post("/register", register);
router.post("/login", login);
router.post("/verify-otp", verifyOtp);
router.get("/otp-config", (_req, res) => {
  try {
    return res.json(getWidgetConfig());
  } catch (error) {
    console.error("MSG91 widget configuration is incomplete:", error.message);
    return res.status(503).json({ message: "Phone verification is not configured on the server" });
  }
});
export default router;
