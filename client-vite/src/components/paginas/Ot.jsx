import React, { useState, useEffect, useCallback } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import Swal from 'sweetalert2';
import FormularioOT from "../ot/FormularioOT";
import TablaOT from "../ot/TablaOT";
import PaginacionOT from "../ot/PaginacionOT";
import AccionesFormularioOT from "../ot/AccionesFormularioOT";
import '../../css/Tables.css';
import '../../css/Forms.css';
import { api } from '../../context/api';
import { useAuth } from '../../context/AuthContext';

const Ot = () => {
  const registroVacio = { ot: '', nombre: '', cliente: '', fecha_inicio: '', fecha_fin: '' };
  //control dinamico
  const [registros, setRegistros] = useState([registroVacio]);
  //control de paginas
  const [paginaActual, setPaginaActual] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [limite] = useState(10);
  const [OTList, setOtList] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState("activas")
  //control funciones
  const [registroEditando, setRegistroEditando] = useState(null); // null si no se está editando
  const [masivo, setMasivo] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const { hasRole } = useAuth();                 
  const esAdmin = !!(hasRole && hasRole("admin"));


  // Actualizar el estado de los registros al pegar múltiples filas
  const actualizarCampo = (index, campo, valor) => {
    setRegistros(prev => {
      const nuevos = [...prev];
      nuevos[index][campo] = valor;
      return nuevos;
    });
  };

  // Manejar el pegado de múltiples filas desde Excel

  const handlePasteEnCampo = (e, startIndex = 0) => {
    e.preventDefault();
    const texto = e.clipboardData.getData("Text");
    const filas = texto.trim().split("\n");

    const nuevos = filas.map((fila) => {
      const cols = fila.split("\t");
      return {
        ot: cols[0]?.trim() || "",
        nombre: cols[1]?.trim() || "",
        cliente: cols[2]?.trim() || "",
        fecha_inicio: cols[3]?.trim() || "",
        fecha_fin: cols[4]?.trim() || ""
      };
    });
    if (filas.length > 1) setMasivo(true);

    setRegistros(prev => {
      const actualizados = [...prev];
      while (actualizados.length < startIndex + nuevos.length) {
        actualizados.push(registroVacio);
      }
      for (let i = 0; i < nuevos.length; i++) {
        actualizados[startIndex + i] = nuevos[i];
      }
      return actualizados;
    });
  };


  const buscarOT = useCallback(() => {
    const estado = filtroEstado === "todas" ? "" : (filtroEstado === "activas" ? "true" : "false");
      api
        .get(`/ot/search?q=${busqueda}&estado=${estado}&page=${paginaActual}&limit=${limite}`)
        .then((res) => {
          setOtList(res.data.data);
          setTotalPaginas(res.data.totalPages);
        });
    
  }, [busqueda, paginaActual, limite, filtroEstado]);

  const editarDatos = (val) => {
    setMasivo(false);
    setRegistroEditando(val.id_ot);
    setRegistros([{ ...val, fecha_inicio: val.fecha_inicio?.split("T")[0], fecha_fin: val.fecha_fin?.split("T")[0] }]);
  };

  const eliminarDatos = (val) => {
    if (!val.id_ot || isNaN(val.id_ot)) {
      Swal.fire("ID inválido");
      return;
    }
    Swal.fire({
      icon: 'warning',
      html: `¿Estás seguro de eliminar esta OT <b>${val.ot}</b>?`,
      showCancelButton: true,
      confirmButtonText: 'Sí',
      cancelButtonText: 'No',
    }).then((result) => {
      if (result.isConfirmed) {
        api.delete(`/ot/delete/${val.id_ot}`)
          .then(() => {
            Swal.fire({
              icon: 'success',
              title: 'OT eliminado',
              html: `La OT <b>${val.ot}</b> fue eliminada correctamente.`,
              timer: 900,
              timerProgressBar: true,
              showConfirmButton: false
            });
            buscarOT();
          })
          .catch((error) => {
            if (error.response?.status === 400) {
              Swal.fire('No permitido', error.response.data, 'warning');
            } else {
              Swal.fire('Error', 'Ocurrió un problema al eliminar la OT.', 'error');
            }
          });
      }
    });
  };



  const limpiarCampos = () => {
    setRegistroEditando(null);
    setRegistros([registroVacio]);
    setMasivo(false);
  };

  useEffect(() => {
    buscarOT();
  }, [paginaActual, busqueda, filtroEstado, buscarOT]);

  const esFechaValida = (fecha) => {
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!regex.test(fecha)) return false;
    const date = new Date(fecha);
    return !isNaN(date.getTime());
  };

  // Validación de campos
  const validarRegistro = (reg) => {
    const { ot, nombre, cliente, fecha_inicio, fecha_fin} = reg;
    if (!ot || !nombre || !cliente || !fecha_inicio || !fecha_fin) return "Campos incompletos";
    if (!esFechaValida(fecha_inicio) || !esFechaValida(fecha_fin)) return "Formato de fecha incorrecto";
    if (new Date(fecha_inicio) > new Date(fecha_fin)) return "Fecha de inicio posterior a entrega";
    return null;
  };


  const registrar = () => {
    const errores = registros.map(validarRegistro).map((err, i) => err ? `Fila ${i + 1}: ${err}` : null).filter(Boolean);
    if (errores.length > 0) {
      Swal.fire({ icon: 'error', title: 'Errores de validación', html: errores.join("<br/>") });
      return;
    }

    const url = registros.length === 1 ? "/create" : "/create-multiple";
    const payload = registros.length === 1
      ? { ...registros[0]}
      : registros.map(r => ({ ...r}));
    

    api.post(`/ot${url}`, payload)
      .then( res => {
				if (registros.length === 1) {
					Swal.fire({ icon: 'success', title: 'OT registrada correctamente' });
				} else {
					const { insertados, duplicados } = res.data;
					let mensaje = `Ots insertadas: ${insertados.length}`;
					if (duplicados.length > 0) {
						mensaje += `<br/>Duplicadas: ${duplicados.join(', ')}`;
					}
					Swal.fire({ icon: 'info', title: 'Resultado del registro', html: mensaje });
				}
        buscarOT();
        setRegistros([registroVacio]);
        setMasivo(false);
      })
      .catch(error => {
        if(error.response?.status===409){
          Swal.fire({icon: 'error', title: 'Error', text: error.response.data})
        }
        else {
          Swal.fire({ icon: 'error', title: 'Error', text: 'Hubo un problema al registrar.' });
        }
      });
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
    api.put(`/ot/update/${registroEditando}`, {
      ...r,
      estado_ot: true,
      coste_ot: 0
    }).then(() => {
      Swal.fire({
        icon: 'success',
        title: 'OT actualizada correctamente'
      });
      buscarOT();
      limpiarCampos();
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

  return (
    <div className="container">
      <div className="card text-center mt-1">
        <div className="card-header">
          <h5 className="card-title">Gestión de OTs</h5>
        </div>

        <div className="card-body">
          <h5 className="card-title">Registro de OTs</h5>
            {esAdmin && (                                   // ⬅️ solo admin ve el form
              <FormularioOT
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

        {esAdmin && (                                     // ⬅️ solo admin ve Acciones
  <div className="card-footer text-muted">
    <AccionesFormularioOT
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
        <div className="row my-3">
          <div className="col-md-8 offset-md-2">
            <div className="d-flex gap-2 align-items-center">
              <label className='me-2 '>Busqueda: </label>
              <select
                id="filtroEstado"
                name="filtroEstado"
                className="form-select form-select-sm"
                style={{ maxWidth: "200px" }}
                value={filtroEstado}
                onChange={(e) => {
                  setFiltroEstado(e.target.value);
                  setPaginaActual(1);
                }}
              >
                <option value="activas">Activas</option>
                <option value="cerradas">Cerradas</option>
                <option value="todas">Todas</option>
              </select>
              <input
                type="text"
                id="search"
                name="search"
                className="form-control form-control-sm"
                autoComplete="off"
                placeholder="Buscar por número OT, proyecto o cliente..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
          </div>
        </div>

        <TablaOT
          OTList={OTList}
          editarDatos={editarDatos}
          eliminarDatos={eliminarDatos}
          esAdmin={esAdmin}
        />

        <PaginacionOT
          paginaActual={paginaActual}
          totalPaginas={totalPaginas}
          setPaginaActual={setPaginaActual}
        />
      </div>
    </div>
  );

}


export default Ot