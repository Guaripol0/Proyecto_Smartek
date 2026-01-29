import React, { useState } from "react";
import { api } from "../../context/api";
import Swal from "sweetalert2";
import InformacionOtModal from "./InformacionOtModal";

const TablaOT = ({ OTList, eliminarDatos, esAdmin, onVerEquipos, onUpdateSuccess }) => {
  const [editandoId, setEditandoId] = useState(null);
  const [datosEdicion, setDatosEdicion] = useState({});
  const [guardando, setGuardando] = useState(false);

  const iniciarEdicion = (ot) => {
    setEditandoId(ot.id_ot);
    setDatosEdicion({
      ot: ot.ot || '',
      nombre: ot.nombre || '',
      cliente: ot.cliente || '',
      fecha_inicio: ot.fecha_inicio?.split("T")[0] || '',
      fecha_fin: ot.fecha_fin?.split("T")[0] || ''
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
    const { ot, nombre, cliente, fecha_inicio, fecha_fin } = datosEdicion;
    if (!ot || !nombre || !cliente || !fecha_inicio || !fecha_fin) {
      return "Todos los campos son requeridos";
    }
    if (new Date(fecha_inicio) > new Date(fecha_fin)) {
      return "La fecha de inicio no puede ser posterior a la fecha de entrega";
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
      await api.put(`/ot/update/${editandoId}`, {
        ...datosEdicion,
        estado_ot: true
      });
      
      Swal.fire({
        icon: 'success',
        title: 'OT actualizada',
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
    <div className="table-wrap">
      <table className="table table-bordered table-sm table-wide">
        <thead>
          <tr>
            <th style={{width: '80px'}}>OT</th>
            <th>Nombre</th>
            <th>Cliente</th>
            <th style={{width: '110px'}}>Fecha Venta</th>
            <th style={{width: '110px'}}>Fecha Entrega</th>
            <th style={{width: '180px'}}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {OTList.length === 0 ? (
            <tr>
              <td colSpan="6" className="text-center">No hay datos registrados</td>
            </tr>
          ) : (
            OTList.map((val) => (
              <tr key={val.id_ot} className={editandoId === val.id_ot ? 'table-warning' : ''}>
                {editandoId === val.id_ot ? (
                  <>
                    <td>
                      <input 
                        type="text" 
                        className="form-control form-control-sm" 
                        style={inputStyle}
                        value={datosEdicion.ot} 
                        onChange={(e) => actualizarCampo('ot', e.target.value)} 
                        onKeyDown={handleKeyDown}
                      />
                    </td>
                    <td>
                      <input 
                        type="text" 
                        className="form-control form-control-sm" 
                        style={inputStyle}
                        value={datosEdicion.nombre} 
                        onChange={(e) => actualizarCampo('nombre', e.target.value)} 
                        onKeyDown={handleKeyDown}
                      />
                    </td>
                    <td>
                      <input 
                        type="text" 
                        className="form-control form-control-sm" 
                        style={inputStyle}
                        value={datosEdicion.cliente} 
                        onChange={(e) => actualizarCampo('cliente', e.target.value)} 
                        onKeyDown={handleKeyDown}
                      />
                    </td>
                    <td>
                      <input 
                        type="date" 
                        className="form-control form-control-sm" 
                        style={inputStyle}
                        value={datosEdicion.fecha_inicio} 
                        onChange={(e) => actualizarCampo('fecha_inicio', e.target.value)} 
                        onKeyDown={handleKeyDown}
                      />
                    </td>
                    <td>
                      <input 
                        type="date" 
                        className="form-control form-control-sm" 
                        style={inputStyle}
                        value={datosEdicion.fecha_fin} 
                        onChange={(e) => actualizarCampo('fecha_fin', e.target.value)} 
                        onKeyDown={handleKeyDown}
                      />
                    </td>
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
                    <td>{val.ot}</td>
                    <td>{val.nombre}</td>
                    <td>{val.cliente}</td>
                    <td>{val.fecha_inicio?.split("T")[0]}</td>
                    <td>{val.fecha_fin?.split("T")[0]}</td>
                    <td className="d-flex gap-1 justify-content-center">
                      {val.estado_ot ? (
                        <>
                          {esAdmin && (
                            <>
                              <button 
                                className="btn btn-info btn-sm" 
                                onClick={() => iniciarEdicion(val)}
                                disabled={editandoId !== null}
                              >
                                Editar
                              </button>
                              <button 
                                className="btn btn-danger btn-sm" 
                                onClick={() => eliminarDatos(val)}
                                disabled={editandoId !== null}
                              >
                                Eliminar
                              </button>
                            </>
                          )}
                          <InformacionOtModal ot={val} onVerEquipos={onVerEquipos}/>
                        </>
                      ) : (
                        <InformacionOtModal ot={val} onVerEquipos={onVerEquipos}/> 
                      )}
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

export default TablaOT;