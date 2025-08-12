import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const RutaPublica = () => {
  const { usuario, loading } = useAuth();

  if (loading) return null;              // opcional: spinner
  return usuario ? <Navigate to="/dashboard" replace /> : <Outlet />;
};

export default RutaPublica;
