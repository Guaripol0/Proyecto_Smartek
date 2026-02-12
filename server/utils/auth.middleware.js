import jwt from "jsonwebtoken";
import "dotenv/config";

const JWT_SECRET = process.env.JWT_SECRET;

export const verificarToken = (req, res, next) => {
  const h = req.headers.authorization;
  const token =
    (h && h.startsWith('Bearer ') && h.slice(7)) ||
    req.query?.token || 
    req.cookies?.access_token;

  if (!token) return res.status(401).json({ error: "Token no enviado" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = payload;
    req.user = { id_usuario: payload.sub, ...payload }; 
    next();
  } catch {
    return res.status(403).json({ error: "Token inválido" });
  }
};
const norm = (r) => {
  const x = String(r || "").toLowerCase().trim();
  return x === "administrador" ? "admin" : x;
};

export const requireRole = (allowed = []) => {
  const allowedNorm = allowed.map(norm);

  return (req, res, next) => {
    if (!req.usuario) return res.status(401).json({ error: "No autenticado" });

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

export const requireAdmin = requireRole(["admin", "administrador"]);
