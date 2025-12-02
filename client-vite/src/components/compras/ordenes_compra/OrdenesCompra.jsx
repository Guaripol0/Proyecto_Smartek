import React, { useEffect, useMemo, useState } from "react";
import { api } from "../../../context/api";
import OrdenesCompraServicios from "./OrdenesCompraServicios";
import OrdenesCompraMateriales from "./OrdenesCompraMateriales";
import ModalProveedor from "./ModalProveedor";
import HistorialOC from "./HistorialOC";

const OrdenesCompra = () => {
  const [proveedores, setProveedores] = useState([]);
  const [tab, setTab] = useState("materiales");
  const [showModalProv, setShowModalProv] = useState(false);

  const cargarProveedores = async () => {
    try{
      const { data } = await api.get("/proveedor/get");
      setProveedores(data || []);
    } catch (err) {
      console.error("Error al cargar proveedores:", err);
    }
  };

  const onProveedorCreado = (nuevoProveedor) =>{
    if (!nuevoProveedor) return;
    setProveedores(prev => [nuevoProveedor, ...prev]);
  };

  useEffect(() => {
    cargarProveedores();
  }, []);

  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
          <h5 className="card-title">Órdenes de compra</h5>
        </div>
        <div className="card-body">
          <ul className="nav nav-tabs mb-3">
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
                Servicios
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

          {tab === 'materiales' && (
            <OrdenesCompraMateriales
              proveedores = {proveedores}
              onNuevoProveedor = {() => setShowModalProv(true)}
              onProveedorCreado = {onProveedorCreado}
            />
          )}

          {tab === 'servicios' && (
            <OrdenesCompraServicios
              proveedores = {proveedores}
              onNuevoProveedor = {() => setShowModalProv(true)}
              onProveedorCreado = {onProveedorCreado}
            />
          )}

          {tab === 'historial' && (
            <HistorialOC proveedores = {proveedores}/>
          )}

        </div>
      </div>

        <ModalProveedor
          show={showModalProv}
          onClose={() => setShowModalProv(false)}
          onCreated={onProveedorCreado}
        />
    </div>
  );
};

export default OrdenesCompra;
