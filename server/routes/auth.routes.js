const express = require("express");
const router = express.Router();
const { register, login } = require("../controllers/auth.controller");
const { verificarToken, requireAdmin } = require("../utils/auth.middleware");

router.post("/register", verificarToken, requireAdmin, register);
router.post("/login", login);


module.exports = router;
