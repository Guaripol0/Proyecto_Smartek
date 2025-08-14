import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const RutaPublica = () => {
  const { usuario, loading, hasRole } = useAuth();

  if (loading) return null;

  if(usuario){
    if (hasRole && hasRole("taller")) {
      return <Navigate to="/listado" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default RutaPublica;
