import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const RutaProtegida = () => {
  const { usuario, loading, hasRole } = useAuth();
  const {pathname} = useLocation();

  if (loading) return null; // o puedes retornar un spinner
  
  if (!usuario) return <Navigate to="/" replace />;

  if (hasRole && hasRole("taller")){
    const permitidas =[
      "/listado",
      /^\/listado\/[^/]+\/[^/]+$/
    ];
    const estaPermitida = permitidas.some(p =>
      typeof p === "string" ? pathname === p : p.test(pathname)
    );
    if (!estaPermitida){
      return <Navigate to="/listado" replace />;
    }

  }

  return <Outlet />;
};

export default RutaProtegida;
