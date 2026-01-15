import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../context/api';
import 'bootstrap/dist/css/bootstrap.min.css';
import Swal from 'sweetalert2';
import FormularioEquipo from '../equipo/FormularioEquipo';
import AccionesFormularioEquipo from '../equipo/AccionesFormularioEquipo';
import TablaEquipo from '../equipo/TablaEquipo';
import PaginacionEquipo from '../equipo/PaginacionEquipo';
import '../../css/Tables.css';
import '../../css/Forms.css';
import { useAuth } from '../../context/AuthContext';

const Equipo = ({ otInicial = null }) => {  
  const registroVacio = { nro_equipo: '', nombre_equipo: '', presupuesto: '' };
  const [registros, setRegistros] = useState([registroVacio]);
  const [equiposPaginados, setEquiposPaginados] = useState([]);
  const [paginaEquipos, setPaginaEquipos] = useState(1);
  const [totalPaginasEquipos, setTotalPaginasEquipos] = useState(1);
  const [limite] = useState(10);
  const [registroEditando, setRegistroEditando] = useState(null);
  const [masivo, setMasivo] = useState(false);
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [otSeleccionada, setOtSeleccionada] = useState(null);

  const { hasRole } = useAuth();
  const esAdmin = !!(hasRole && hasRole("admin"));

  useEffect(() => {
    api.get("ot/activas")
      .then(res => setOtsDisponibles(res.data))
      .catch(err => console.error("Error al cargar OTs", err));
  }, []);

  useEffect(() => {
    if (otInicial) {
      setOtSeleccionada(otInicial);
      setPaginaEquipos(1);
    }
  }, [otInicial]);

  const cargarEquipos = useCallback(() => {
    if (otSeleccionada) {
      api.get(`equipo/ot/paged/${otSeleccionada.id_ot}?page=${paginaEquipos}&limit=${limite}`)
        .then(res => {
          setEquiposPaginados(res.data.data);
          setTotalPaginasEquipos(res.data.totalPages);
        })
        .catch(err => console.error("Error al obtener equipos paginados", err));
    }
  }, [otSeleccionada, paginaEquipos, limite]);

  useEffect(() => {
    cargarEquipos();
  }, [cargarEquipos]);

  const actualizarCampo = (index, campo, valor) => {
    setRegistros(prev => {
      const nuevos = [...prev];
      nuevos[index][campo] = valor;
      return nuevos;
    });
  };

  const handlePasteEnCampo = (e, startIndex = 0) => {
    e.preventDefault();
    const texto = e.clipboardData.getData("Text");
    const filas = texto.split("\n");

    const nuevos = filas.map((fila) => {
      const columnas = fila.split("\t");
      return {
        nro_equipo: columnas[0]?.trim() || '',
        nombre_equipo: columnas[1]?.trim() || '',
        presupuesto: columnas[2]?.trim() || ''
      };
    });
    if (filas.length > 1) setMasivo(true);

    setRegistros((prev) => {
      const copia = [...prev];
      while (copia.length < startIndex + nuevos.length) {
        copia.push(registroVacio);
      }
      for (let i = 0; i < nuevos.length; i++) {
        copia[startIndex + i] = nuevos[i];
      }
      return copia;
    });
  };

  const validarRegistro = (reg) => {
    const { nro_equipo, nombre_equipo, presupuesto } = reg;
    if (!nro_equipo || !nombre_equipo || !presupuesto) return "Campos incompletos";
    return null;
  };

  const registrar = () => {
    const errores = registros.map(validarRegistro).map((err, i) => err ? `Fila ${i + 1}: ${err}` : null).filter(Boolean);
    if (errores.length > 0) {
      Swal.fire({ icon: 'error', title: 'Error de validación', html: errores.join("<br/>") });
      return;
    }
    if (!otSeleccionada) {
      Swal.fire({ icon: 'warning', title: 'Debe seleccionar una OT' });
      return;
    }
    const url = registros.length === 1 ? "/create" : "/create-multiple";
    const payload = registros.length === 1
      ? { ...registros[0], costo: 0, id_ot: otSeleccionada?.id_ot }
      : registros.map(r => ({ ...r, costo: 0, id_ot: otSeleccionada?.id_ot }));

    api.post(`equipo${url}`, payload)
      .then(res => {
        if (registros.length === 1) {
          Swal.fire({ icon: 'success', title: 'Equipo registrado correctamente' });
        } else {
          const { insertados, duplicados } = res.data;
          let mensaje = `Equipos insertados: ${insertados.length}`;
          if (duplicados.length > 0) {
            mensaje += `<br/>Duplicados: ${duplicados.join(', ')}`;
          }
          Swal.fire({ icon: 'info', title: 'Resultado del registro', html: mensaje });
        }
        setRegistros([registroVacio]);
        setMasivo(false);
        cargarEquipos();
      })
      .catch(error => {
        if (error.response?.status === 409) {
          Swal.fire({ icon: 'error', title: 'Error', text: error.response.data });
        } else {
          Swal.fire({ icon: 'error', title: 'Error', text: 'Hubo un problema al registrar.' });
        }
      });
  };

  const limpiarCampos = () => {
    setRegistroEditando(null);
    setRegistros([registroVacio]);
    setMasivo(false);
  };

  const actualizarDatos = () => {
    const r = registros[0];
    if (validarRegistro(r)) {
      Swal.fire({
        icon: 'warning',
        title: 'Campos inválidos',
        text: validarRegistro(r)
      });
      return;
    }
    api.put(`equipo/update/${registroEditando.id_equipo}`, {
      ...r,
      costo: registroEditando.costo,
      id_ot: otSeleccionada?.id_ot
    }).then(() => {
      Swal.fire({
        icon: 'success',
        title: 'Equipo actualizado correctamente'
      });
      limpiarCampos();
      cargarEquipos();
    }).catch((error) => {
      Swal.fire({
        icon: 'error',
        title: 'Oops...',
        text: JSON.parse(JSON.stringify(error)).message === "Network Error"
          ? "Error de conexión, intente más tarde"
          : JSON.parse(JSON.stringify(error)).message,
      });
    });
  };

  const eliminarDatos = (equipo) => {
    Swal.fire({
      icon: 'warning',
      title: `¿Eliminar equipo ${equipo.nro_equipo}?`,
      showCancelButton: true,
      confirmButtonText: 'Sí',
      cancelButtonText: 'No'
    }).then((result) => {
      if (result.isConfirmed) {
        api.delete(`equipo/delete/${equipo.id_equipo}`)
          .then(() => {
            Swal.fire({ icon: 'success', title: 'Equipo eliminado correctamente' });
            cargarEquipos();
          })
          .catch((error) => {
            if (error.response?.status === 400) {
              Swal.fire('No permitido', error.response.data, 'warning');
            } else {
              Swal.fire('Error', 'Ocurrió un problema al eliminar el equipo.', 'error');
            }
          });
      }
    });
  };

  const editarDatos = (equipo) => {
    setMasivo(false);
    setRegistroEditando(equipo);
    setRegistros([{
      nro_equipo: equipo.nro_equipo,
      nombre_equipo: equipo.nombre_equipo,
      presupuesto: equipo.presupuesto
    }]);
  };

  return (
    <div className='card text-center'>
      <div className="card-header">
        <h5 className='card-title'>Gestión de equipos</h5>
      </div>
      <div className="card-body">
        <div className="text-start border-bottom pb-2 mb-3">
          <h5 className="text-center">Registro de Equipos</h5>
        </div>
        <div className="mb-3 d-flex justify-content-start">
          <div className="dropdown">
            <button
              className="btn btn-secondary dropdown-toggle btn-sm"
              type="button"
              id="dropdownMenuButton1"
              data-bs-toggle="dropdown"
              aria-expanded="false"
            >
              {otSeleccionada ? `OT seleccionada: ${otSeleccionada.ot}` : "Seleccione una OT"}
            </button>
            <ul
              className="dropdown-menu"
              aria-labelledby="dropdownMenuButton1"
              style={{ maxHeight: '200px', overflowY: 'auto' }}
            >
              {otsDisponibles.map((ot) => (
                <li key={ot.id_ot}>
                  <button
                    className="dropdown-item"
                    onClick={() => {
                      setOtSeleccionada(ot);
                      setPaginaEquipos(1);
                    }}
                  >
                    OT {ot.ot}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {esAdmin && (
          <FormularioEquipo
            registros={registros}
            masivo={masivo}
            actualizarCampo={actualizarCampo}
            handlePasteEnCampo={handlePasteEnCampo}
            setRegistros={setRegistros}
            registroVacio={registroVacio}
            setMasivo={setMasivo}
          />
        )}
      </div>
      
      {esAdmin && (
        <div className="card-footer text-muted">
          <AccionesFormularioEquipo
            masivo={masivo}
            registroEditando={registroEditando}
            registrar={registrar}
            actualizarDatos={actualizarDatos}
            limpiarCampos={limpiarCampos}
            registros={registros}
            setMasivo={setMasivo}
            setRegistros={setRegistros}
            registroVacio={registroVacio}
          />
        </div>
      )}
      
      {otSeleccionada ? (
        <>
          <TablaEquipo
            equipoList={equiposPaginados}
            editarDatos={editarDatos}
            eliminarDatos={eliminarDatos}
            esAdmin={esAdmin}
          />
          <PaginacionEquipo
            paginaActual={paginaEquipos}
            totalPaginas={totalPaginasEquipos}
            setPaginaActual={setPaginaEquipos}
          />
        </>
      ) : (
        <div className="text-center my-3">
          <span className="text-muted">Seleccione una OT para ver sus equipos</span>
        </div>
      )}
    </div>
  );
};

export default Equipo;