import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const RutaProtegida = () => {
  const { usuario, loading, hasRole } = useAuth();

  if (loading) return null; // o puedes retornar un spinner
  
  return usuario ? <Outlet /> : <Navigate to="/" />;
};

export default RutaProtegida;
