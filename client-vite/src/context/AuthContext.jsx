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

function extractRole(decoded) {
  return decoded.rol || decoded.role || decoded.Rol || null;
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
          setUsuario({...decoded, rol: extractRole(decoded)});
        } else {
          limpiarToken(); // Si el token ha expirado, limpiar el estado del usuario
        }
      } catch (err) {
        limpiarToken(); // Si hay un error al decodificar, limpiar el estado del usuario
      }
    }
    setLoading(false);
  }, []);
  
  
  
  const login = (token, remember = false) => {
    limpiarToken();
    (remember ? localStorage : sessionStorage).setItem("token", token);
    const decoded = jwtDecode(token);
    setUsuario({ ...decoded, rol: extractRole(decoded) });
  };
  

  const logout = () => {
    limpiarToken();
    setUsuario(null);
  };

  const limpiarToken = () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
  };
  
  const hasRole = (...roles) => !!usuario && roles.includes(usuario.rol);
  const can = (capability) => !!usuario && PERMISSIONS[capability]?.includes(usuario.rol);

  return (
    <AuthContext.Provider value={{ usuario, login, logout, loading, hasRole, can}}>
      {children}
    </AuthContext.Provider>
  );

  
};


