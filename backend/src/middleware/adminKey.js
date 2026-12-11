export function requireAdminKey(req, res, next) {
  const supplied = req.headers["x-admin-key"];
  if (!process.env.ADMIN_API_KEY || supplied !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ message: "Invalid administrator credentials" });
  }
  next();
}
