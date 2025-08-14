import { z } from "zod";

export const PasswordSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .max(72, "Máximo 72 caracteres");

export const SignupSchema = z
  .object({
    email: z.string().trim().email("Email inválido"),
    password: PasswordSchema,
    confirm: z.string()
  })
  .refine((d) => d.password === d.confirm, {
    message: "Las contraseñas no coinciden",
    path: ["confirm"]
  });
