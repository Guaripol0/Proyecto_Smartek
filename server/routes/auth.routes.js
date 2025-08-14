import { Router } from "express";
import * as authMiddleware from "../utils/auth.middleware.js";
import { register, login} from "../controllers/auth.controller.js";

const { verificarToken, requireAdmin } = authMiddleware;
const router = Router();

router.post("/register", verificarToken, requireAdmin, register);
router.post("/login", login);


export default router;