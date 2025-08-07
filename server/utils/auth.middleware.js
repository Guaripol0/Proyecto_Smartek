const jwt = require("jsonwebtoken");
require("dotenv").config();

const JWT_SECRET = process.env.JWT_SECRET;

const verificarToken = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "Token no enviado" });

  const token = header.split(" ")[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.usuario = payload;
    next();
  } catch (err) {
    return res.status(403).json({ error: "Token inválido" });
  }
};

const requireAdmin = (req, res, next) => {
	if(req.usuario.rol !== 'admin'){
		return res.status(403).json({ error: "Acceso denegado. Rol no autorizado."})
	}
	next();
}

module.exports = {verificarToken, requireAdmin};
