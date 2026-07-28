import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../../../context/api";
import OrdenesCompraServicios from "./OrdenesCompraServicios";
import OrdenesCompraMateriales from "./OrdenesCompraMateriales";
import ModalProveedor from "./ModalProveedor";
import HistorialOC from "./HistorialOC";

const OrdenesCompra = ({ combinaciones, setCombinaciones, equiposPorOt, setEquiposPorOt }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [proveedores, setProveedores] = useState([]);
  const [tab, setTab] = useState("materiales");
  const [abrirOcId, setAbrirOcId] = useState(null);
  const [otFilterInicial] = useState(location.state?.otFilter ?? null);
  const [showModalProv, setShowModalProv] = useState(false);

  useEffect(() => {
    if (location.state?.tab) {
      setTab(location.state.tab);
      if (location.state?.abrirOcId) setAbrirOcId(location.state.abrirOcId);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state?.tab]);

  const cargarProveedores = async () => {
    try {
      const { data } = await api.get("/proveedor/get");
      setProveedores(data || []);
    } catch (err) {
      console.error("Error al cargar proveedores:", err);
    }
  };

  const onProveedorCreado = (nuevoProveedor) => {
    if (!nuevoProveedor) return;
    setProveedores(prev => [nuevoProveedor, ...prev]);
  };

  useEffect(() => {
    cargarProveedores();
  }, []);

  return (
    <div className="container-fluid py-3">
      <div className="card shadow">
        <div className="card-header">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <h5 className="my-0 font-weight-normal">Órdenes de Compra</h5>
          </div>
          
          <ul className="nav nav-tabs card-header-tabs">
            <li className="nav-item">
              <button 
                className={`nav-link ${tab === 'materiales' ? 'active' : ''}`}
                onClick={() => setTab('materiales')}
              >
                Materiales  
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${tab === 'servicios' ? 'active' : ''}`}
                onClick={() => setTab('servicios')}
              >
                Servicios / Importación
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-link ${tab === 'historial' ? 'active' : ''}`} 
                onClick={() => setTab('historial')}
              >
                Historial
              </button>
            </li>
          </ul>
        </div>

        <div className="card-body">
          {tab === 'materiales' && (
            <OrdenesCompraMateriales
              proveedores={proveedores}
              onNuevoProveedor={() => setShowModalProv(true)}
              onProveedorCreado={onProveedorCreado}
              combinaciones={combinaciones}
              setCombinaciones={setCombinaciones}
              equiposPorOt={equiposPorOt}
              setEquiposPorOt={setEquiposPorOt}
            />
          )}

          {tab === 'servicios' && (
            <OrdenesCompraServicios
              proveedores={proveedores}
              onNuevoProveedor={() => setShowModalProv(true)}
              onProveedorCreado={onProveedorCreado}
              combinaciones={combinaciones}
              setCombinaciones={setCombinaciones}
              equiposPorOt={equiposPorOt}
              setEquiposPorOt={setEquiposPorOt}
            />
          )}

          {tab === 'historial' && (
            <HistorialOC
              proveedores={proveedores}
              abrirOcId={abrirOcId}
              onOcAbierta={() => setAbrirOcId(null)}
              otFilterInicial={otFilterInicial}
            />
          )}
        </div>
      </div>

      <ModalProveedor
        show={showModalProv}
        onClose={() => setShowModalProv(false)}
        onCreated={onProveedorCreado}
        proveedores={proveedores}
      />
    </div>
  );
};

export default OrdenesCompra;