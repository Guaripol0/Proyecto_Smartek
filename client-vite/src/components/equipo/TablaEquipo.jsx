import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../context/api";
import Swal from "sweetalert2";

const TablaEquipo = ({ equipoList, eliminarDatos, esAdmin, otSeleccionada, onUpdateSuccess }) => {
  const navigate = useNavigate();
  const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL"));

  const [editandoId, setEditandoId] = useState(null);
  const [datosEdicion, setDatosEdicion] = useState({});
  const [guardando, setGuardando] = useState(false);

  const iniciarEdicion = (equipo) => {
    setEditandoId(equipo.id_equipo);
    setDatosEdicion({
      nro_equipo: equipo.nro_equipo || '',
      nombre_equipo: equipo.nombre_equipo || '',
      presupuesto: equipo.presupuesto || '',
      costo: equipo.costo || 0
    });
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setDatosEdicion({});
  };

  const actualizarCampo = (campo, valor) => {
    setDatosEdicion(prev => ({ ...prev, [campo]: valor }));
  };

  const validarDatos = () => {
    const { nro_equipo, nombre_equipo, presupuesto } = datosEdicion;
    if (!nro_equipo || !nombre_equipo || !presupuesto) {
      return "Todos los campos son requeridos";
    }
    return null;
  };

  const guardarEdicion = async () => {
    const error = validarDatos();
    if (error) {
      Swal.fire({ icon: 'warning', title: 'Validación', text: error });
      return;
    }

    setGuardando(true);
    try {
      await api.put(`/equipo/update/${editandoId}`, {
        ...datosEdicion,
        id_ot: otSeleccionada?.id_ot
      });
      
      Swal.fire({
        icon: 'success',
        title: 'Equipo actualizado',
        timer: 1200,
        showConfirmButton: false
      });
      setEditandoId(null);
      setDatosEdicion({});
      if (onUpdateSuccess) onUpdateSuccess();
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Error al actualizar',
        text: error.response?.data || 'Error de conexión'
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      guardarEdicion();
    } else if (e.key === 'Escape') {
      cancelarEdicion();
    }
  };

  const inputStyle = { 
    padding: '2px 4px', 
    fontSize: '0.8rem',
    minWidth: '60px'
  };

  return (
    <div className="table-responsive-md">
      <table className="table table-bordered table-sm">
        <thead>
          <tr>
            <th style={{width: '100px'}}>Nro Equipo</th>
            <th>Nombre Equipo</th>
            <th style={{width: '120px'}}>Presupuesto</th>
            <th style={{width: '120px'}}>Costo</th>
            <th style={{width: '220px'}}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {equipoList.length === 0 ? (
            <tr>
              <td colSpan="5" className="text-center">No hay equipos registrados para esta OT</td>
            </tr>
          ) : (
            equipoList.map((equipo, i) => (
              <tr key={i} className={editandoId === equipo.id_equipo ? 'table-warning' : ''}>
                {editandoId === equipo.id_equipo ? (
                  <>
                    <td>
                      <input 
                        type="text" 
                        className="form-control form-control-sm" 
                        style={inputStyle}
                        value={datosEdicion.nro_equipo} 
                        onChange={(e) => actualizarCampo('nro_equipo', e.target.value)} 
                        onKeyDown={handleKeyDown}
                      />
                    </td>
                    <td>
                      <input 
                        type="text" 
                        className="form-control form-control-sm" 
                        style={inputStyle}
                        value={datosEdicion.nombre_equipo} 
                        onChange={(e) => actualizarCampo('nombre_equipo', e.target.value)} 
                        onKeyDown={handleKeyDown}
                      />
                    </td>
                    <td>
                      <input 
                        type="number" 
                        className="form-control form-control-sm" 
                        style={inputStyle}
                        value={datosEdicion.presupuesto} 
                        onChange={(e) => actualizarCampo('presupuesto', e.target.value)} 
                        onKeyDown={handleKeyDown}
                      />
                    </td>
                    <td className="text-end">${fmt(datosEdicion.costo)}</td>
                    <td>
                      <div className="d-flex gap-1 justify-content-center">
                        <button 
                          className="btn btn-success btn-sm" 
                          onClick={guardarEdicion} 
                          disabled={guardando}
                        >
                          {guardando ? <span className="spinner-border spinner-border-sm"></span> : 'Guardar'}
                        </button>
                        <button 
                          className="btn btn-secondary btn-sm" 
                          onClick={cancelarEdicion} 
                          disabled={guardando}
                        >
                          Cancelar
                        </button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td>{equipo.nro_equipo}</td>
                    <td>{equipo.nombre_equipo}</td>
                    <td className="text-end">${fmt(equipo.presupuesto)}</td>
                    <td className="text-end">${fmt(equipo.costo)}</td>
                    <td className="d-flex gap-1 justify-content-center">
                      {esAdmin && (
                        <>
                          <button 
                            className="btn btn-info btn-sm" 
                            onClick={() => iniciarEdicion(equipo)}
                            disabled={editandoId !== null}
                          >
                            Editar
                          </button>
                          <button 
                            className="btn btn-danger btn-sm" 
                            onClick={() => eliminarDatos(equipo)}
                            disabled={editandoId !== null}
                          >
                            Eliminar
                          </button>
                        </>
                      )}
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => navigate(`/listado/${equipo.id_ot}/${equipo.id_equipo}`)}
                        disabled={editandoId !== null}
                      >
                        Listado
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default TablaEquipo;