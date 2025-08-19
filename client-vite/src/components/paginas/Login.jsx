import React, { useState} from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { api } from "../../context/api";

const Login = () => {
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [recordarSesion, setRecordarSesion] = useState(false);
  const auth = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
  
    if (!email || !contrasena) {
      setError("Todos los campos son obligatorios");
      return;
    }
  
    try {
      setLoading(true);
      const res = await api.post("/auth/login", { email, contrasena });
  
      // 🔹 login devuelve { rol, roles } normalizados
      const { rol } = auth.login(res.data.token, recordarSesion);
  
      // 🔹 Redirección según rol
      navigate(rol === "taller" ? "/listado" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Error al iniciar sesión");
    } finally {
      setLoading(false);
    }
  };
  

  return (
    <div className="container-fluid min-vh-100 d-flex flex-column flex-lg-row p-0">
      <div className="d-flex flex-column justify-content-center align-items-center flex-fill p-4">
        <div className="w-100" style={{ maxWidth: "350px" }}>
          <div className="text-center mb-4">
            <img
              src="/Logo_smartek.png"
              alt="Logo Smartek"
              style={{ maxWidth: "200px", height: "auto" }}
              className="mb-3"
            />
            <p className="text-muted">
              Ingresa tu Email y Contraseña para acceder a tu cuenta
            </p>
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div className="form-group mb-3">
              <label htmlFor="email">
                Email <span className="text-danger">*</span>
              </label>
              <input
                type="email"
                className="form-control"
                id="email"
                placeholder="usuario@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group mb-4">
              <label htmlFor="password">
                Contraseña <span className="text-danger">*</span>
              </label>
              <input
                type="password"
                className="form-control"
                id="password"
                placeholder="Contraseña"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                required
              />
            </div>

            <div className="form-check mb-3">
              <input
                type="checkbox"
                className="form-check-input"
                id="recordarSesion"
                checked={recordarSesion}
                onChange={(e) => setRecordarSesion(e.target.checked)}
              />
              <label className="form-check-label" htmlFor="recordarSesion">
                Recordar sesión
              </label>
            </div>

            <button type="submit" className="btn btn-primary w-100" disabled={loading}>
              {loading ? "Iniciando sesión..." : "Iniciar sesión"}
            </button>
          </form>
        </div>
      </div>
      <div
        className="d-none d-lg-block"
        style={{
          width: "50vw",               // o "480px"
          height: "100vh",
          backgroundImage: "url('/imagen.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center" // "right", "left 20%", etc.
        }}
      />
    </div>
  );
};

export default Login;
