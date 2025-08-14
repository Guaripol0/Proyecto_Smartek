import crypto from "crypto";

const PEPPER = process.env.PASSWORD_PEPPER || "";
export function passwordFingerprint(plain) {
  if (!PEPPER) throw new Error("PASSWORD_PEPPER no configurado");
  return crypto.createHmac("sha256", PEPPER).update(plain, "utf8").digest("hex");
}
