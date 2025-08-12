import { createContext, useContext, useEffect, useState } from "react";
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log("Cargando AuthContext...");
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    console.log("Token detectado al montar:", token);      
    if (token) {
      try {
        const decoded = jwtDecode(token);
        if (decoded.exp * 1000 > Date.now()) {
          setUsuario(decoded);
        } else {
          limpiarToken(); // Si el token ha expirado, limpiar el estado del usuario
        }
      } catch (err) {
        limpiarToken(); // Si hay un error al decodificar, limpiar el estado del usuario
      }
    }
    setLoading(false);
  }, []);
  
  
  
  const login = (token, guardarEnLocal = false) => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    
    if (guardarEnLocal) {
      localStorage.setItem("token", token);
    } else {
      sessionStorage.setItem("token", token);
    }
  
    const decoded = jwtDecode(token);
    setUsuario(decoded);
  };
  

  const logout = () => {
    limpiarToken();
    setUsuario(null);
  };

  const limpiarToken = () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
  };
  
  return (
    <AuthContext.Provider value={{ usuario, login, logout, loading}}>
      {children}
    </AuthContext.Provider>
  );

  
};

// Hook para acceder al contexto
export const useAuth = () => useContext(AuthContext);
