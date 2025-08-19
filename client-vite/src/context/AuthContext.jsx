import { createContext, useContext, useEffect, useState } from "react";
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();
// Hook para acceder al contexto
export const useAuth = () => useContext(AuthContext);

// Mapa de permisos por capability => roles permitidos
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
  
  
  
  const login = (token, remember = false) => {
    limpiarToken();
    (remember ? localStorage : sessionStorage).setItem("token", token);
    const decoded = jwtDecode(token);
    const roles = extractRoles(decoded);
    setUsuario({ ...decoded, roles, rol: roles[0] ?? null });
    return { roles, rol: roles[0] ?? null };
  };
  

  const logout = () => {
    limpiarToken();
    setUsuario(null);
  };

  const limpiarToken = () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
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


