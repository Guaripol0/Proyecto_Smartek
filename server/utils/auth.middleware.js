// utils/auth.middleware.js
import jwt from "jsonwebtoken";
import "dotenv/config";

const JWT_SECRET = process.env.JWT_SECRET;

// Extrae token desde Authorization: Bearer ... (y opcionalmente query/cookie si usas SSE/cookies)
export const verificarToken = (req, res, next) => {
  const h = req.headers.authorization;
  const token =
    (h && h.startsWith('Bearer ') && h.slice(7)) ||
    req.query?.token || // opcional
    req.cookies?.access_token;

  if (!token) return res.status(401).json({ error: "Token no enviado" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = payload;
    next();
  } catch {
    return res.status(403).json({ error: "Token inválido" });
  }
};
// Normaliza nombres de rol (acepta “administrador” como “admin”)
const norm = (r) => {
  const x = String(r || "").toLowerCase().trim();
  return x === "administrador" ? "admin" : x;
};

// Primero definimos requireRole…
export const requireRole = (allowed = []) => {
  const allowedNorm = allowed.map(norm);

  return (req, res, next) => {
    if (!req.usuario) return res.status(401).json({ error: "No autenticado" });

    // Soporta roles: [...] o rol: "..."
    const rolesUsuario = Array.isArray(req.usuario.roles)
      ? req.usuario.roles.map(norm)
      : (req.usuario.rol ? [norm(req.usuario.rol)] : []);

    const ok = rolesUsuario.some((r) => allowedNorm.includes(r));
    if (!ok) {
      return res
        .status(403)
        .json({ error: "Acceso denegado. Rol no autorizado." });
    }
    next();
  };
};

// …y recién después usamos requireRole para derivar requireAdmin
export const requireAdmin = requireRole(["admin", "administrador"]);
