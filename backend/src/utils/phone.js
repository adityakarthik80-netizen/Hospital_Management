export function normalizePhone(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  let phone = String(value).trim().replace(/\D/g, "");
  if (phone.startsWith("00")) phone = phone.slice(2);
  if (/^[6-9]\d{9}$/.test(phone)) return `91${phone}`;
  if (/^91[6-9]\d{9}$/.test(phone)) return phone;
  return /^[1-9]\d{7,14}$/.test(phone) ? phone : null;
}
