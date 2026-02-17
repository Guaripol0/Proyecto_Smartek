import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

export const PERMISSIONS = {
  "sierra:definir": ["supervisor", "admin"],
  "sierra:editar":  ["taller", "admin"],
  "sierra:ver":     ["taller", "supervisor", "admin"],
};

const normalizeRole = (r) => {
  const x = String(r || '').toLowerCase().trim();
  if (x === 'administrador') return 'admin';
  return x;
}

function extractRoles(decoded) {
  if(Array.isArray(decoded.roles)) return decoded.roles.map(normalizeRole);

  const single = decoded.rol || decoded.role || decoded.Rol || null;
  if(single) return [normalizeRole(single)];

  return[];
}

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(null);
  const [loading, setLoading] = useState(true);

  const limpiarToken = () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
  };

  const logout = () => {
    limpiarToken();
    setUsuario(null);
  };

  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        if (!decoded.exp || decoded.exp * 1000 > Date.now()) {
          const roles = extractRoles(decoded);
          setUsuario({ ...decoded, roles, rol: roles[0] ?? null });
        } else {
          limpiarToken();
        }
      } catch {
        limpiarToken();
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const verificarExpiracion = () => {
      const token = localStorage.getItem("token") || sessionStorage.getItem("token");

      if(!token){
        if(usuario){
          logout();
          if (window.location.pathname !== "/"){
            window.location.href = "/";
          }
        }
        return;
      }

      try{
        const decoded = jwtDecode(token);
        if(decoded.exp && decoded.exp * 1000 <= Date.now()){
          console.warn("Token expirado, cerrando sesión...");
          logout();
          if(window.location.pathname !== "/"){
            window.location.href = "/";
          }
        }
      } catch {
        console.warn("Token inválido, cerrando sesión...");
        logout();
        if(window.location.pathname !== "/"){
          window.location.href = "/";
        }
      }
    };

    verificarExpiracion();

    const intervalo = setInterval(verificarExpiracion, 60000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible"){
        verificarExpiracion();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [usuario, logout]);
  
  
  
  const login = (token, remember = false) => {
    limpiarToken();
    (remember ? localStorage : sessionStorage).setItem("token", token);
    const decoded = jwtDecode(token);
    const roles = extractRoles(decoded);
    setUsuario({ ...decoded, roles, rol: roles[0] ?? null });
    return { roles, rol: roles[0] ?? null };
  };
   
  const hasRole = (...roles) =>
    !!usuario &&
    Array.isArray(usuario.roles) &&
    usuario.roles.some((r) => roles.map(normalizeRole).includes(r));

  const can = (capability) =>
    !!usuario &&
    Array.isArray(usuario.roles) &&
    PERMISSIONS[capability]?.some((r) => usuario.roles.includes(r));

  return (
    <AuthContext.Provider value={{ usuario, login, logout, loading, hasRole, can }}>
      {children}
    </AuthContext.Provider>
  );
};
