import { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    console.log("Token detectado al montar:", token);
    if (token) {
      try {
        const decoded = jwtDecode(token);
        if (decoded.exp * 1000 > Date.now()) {
          setUsuario(decoded);
        } else {
          logout(false); // evitar redirigir al login aquí
        }
      } catch (err) {
        logout(false); // evitar redirigir al login aquí
      }
    }
    setLoading(false);
  }, []);
  
  
  
  const login = (token, guardarEnLocal = false) => {
    if (guardarEnLocal) {
      sessionStorage.removeItem("token"); // Limpia el otro
      localStorage.setItem("token", token);
    } else {
      localStorage.removeItem("token"); // Limpia el otro
      sessionStorage.setItem("token", token);
    }
  
    const decoded = jwtDecode(token);
    setUsuario(decoded);
    navigate("/dashboard");
  };
  

  const logout = (redirigir = true) => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    setUsuario(null);
    if (redirigir) navigate("/login");
  };  
  
  return (
    <AuthContext.Provider value={{ usuario, login, logout, loading}}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook para acceder al contexto
export const useAuth = () => useContext(AuthContext);
