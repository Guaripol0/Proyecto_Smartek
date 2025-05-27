import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import 'bootstrap/dist/css/bootstrap.min.css';
import Swal from 'sweetalert2';

const Ot = () => {
    //control dinamico
    const [registros, setRegistros] = useState([
      { ot: "", nombre: "", cliente: "", fecha_inicio: "", fecha_fin: "", presupuesto: "" }
    ]);
    const registroVacio = { ot: "", nombre: "", cliente: "", fecha_inicio: "", fecha_fin: "", presupuesto: "" };    
    //control de paginas
    const [paginaActual, setPaginaActual] = useState(1);
    const [totalPaginas, setTotalPaginas] = useState(1);
    const [limite] = useState(10);
    //control funciones
    const [registroEditando, setRegistroEditando] = useState(null); // null si no se está editando
    const [masivo, setMasivo] = useState(false);
    const [busqueda, setBusqueda] = useState("");
    const [OTList, setOtList] = useState([]);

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
          fecha_fin: cols[4]?.trim() || "",
          presupuesto: cols[5]?.trim() || ""
        };
      });
      if (filas.length > 1) setMasivo(true);

    
      setRegistros(prev => {
        const actualizados = [...prev];
    
        // Asegurarse de tener suficientes filas para pegar los datos
        while (actualizados.length < startIndex + nuevos.length) {
          actualizados.push({ ot: "", nombre: "", cliente: "", fecha_inicio: "", fecha_fin: "", presupuesto: "" });
        }
    
        // Pegar los datos
        for (let i = 0; i < nuevos.length; i++) {
          actualizados[startIndex + i] = nuevos[i];
        }
    
        return actualizados;
      });
    };
    
    
    
    

    const esFechaValida = (fecha) => {
      // Expresión regular básica para validar fechas en formato YYYY-MM-DD
      const regex = /^\d{4}-\d{2}-\d{2}$/;
      if (!regex.test(fecha)) return false;
      const date = new Date(fecha);
      return !isNaN(date.getTime());
    };

    // Validación de campos
    const validarRegistro = (reg) => {
      const { ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto } = reg;
      if (!ot || !nombre || !cliente || !fecha_inicio || !fecha_fin || !presupuesto) return "Campos incompletos";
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
        ? { ...registros[0], estado_ot: true, coste_ot: 0 }
        : registros.map(r => ({ ...r, estado_ot: true, coste_ot: 0 }));
    
      axios.post(`http://localhost:3001${url}`, payload)
        .then(() => {
          Swal.fire({ icon: 'success', title: 'Registro exitoso' });
          mostrarDatos();
          setRegistros([registroVacio]);
          setMasivo(false);
        })
        .catch(() => {
          Swal.fire({ icon: 'error', title: 'Error', text: 'Hubo un problema al registrar.' });
        });
    };
        
    const actualizarDatos = () => {
      const r=registros[0];
      if (!validarRegistro(r)) {
        Swal.fire({
          icon: 'warning',
          title: 'Campos inválidos',
          text: validarRegistro(r)
        });
        return;
      }
      axios.put(`http://localhost:3001/update/${registroEditando}`, {
        ...r,
        estado_ot: true,
        coste_ot: 0
      }).then(() => {
        Swal.fire({
          icon: 'success',
          title: 'OT actualizada correctamente'
        });
        mostrarDatos();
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
          axios.delete(`http://localhost:3001/delete/${val.id_ot}`)
            .then(() => {
              Swal.fire({
                icon: 'success',
                title: 'OT eliminado',
                html: `La OT <b>${val.ot}</b> fue eliminada correctamente.`,
                timer: 900,
                timerProgressBar: true,
                showConfirmButton: false
              });
              mostrarDatos();
              limpiarCampos();
            })
            .catch((error) => {
              Swal.fire({
                icon: 'error',
                title: 'Oops...',
                text: JSON.parse(JSON.stringify(error)).message==="Network Error" ? "Error de conexión, intente más tarde" : JSON.parse(JSON.stringify(error)).message,
            });
            });
        }
      });
    };
    
  
  
    const mostrarDatos = useCallback((page = paginaActual) => {
      axios
        .get(`http://localhost:3001/list/paged?page=${page}&limit=${limite}`)
        .then((res) => {
          setOtList(res.data.data);
          setTotalPaginas(res.data.totalPages);
        });
    }, [paginaActual, limite]);
    

    
    const buscarOT = useCallback(() => {
      if (busqueda.trim() === "") {
        mostrarDatos(paginaActual);
      } else {
        axios
          .get(`http://localhost:3001/list/search?q=${busqueda}&page=${paginaActual}&limit=${limite}`)
          .then((res) => {
            setOtList(res.data.data);
            setTotalPaginas(res.data.totalPages);
          });
      }
    }, [busqueda, paginaActual, limite, mostrarDatos]);

    const getVisiblePages = (current, total, maxButtons = 5) => {
      let start = Math.max(current - Math.floor(maxButtons / 2), 1);
      let end = start + maxButtons - 1;
    
      if (end > total) {
        end = total;
        start = Math.max(end - maxButtons + 1, 1);
      }
    
      const pages = [];
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      return pages;
    };
       
  
    const limpiarCampos = () => {
      setRegistroEditando(null);
      setRegistros([registroVacio]);
      setMasivo(false);
    };
    
    
    
  
    const editarDatos = (val) => {
      setMasivo(false);
      setRegistroEditando(val.id_ot);
      setRegistros([
        {
          ot: val.ot,
          nombre: val.nombre,
          cliente: val.cliente,
          fecha_inicio: val.fecha_inicio?.split("T")[0] || "",
          fecha_fin: val.fecha_fin?.split("T")[0] || "",
          presupuesto: val.presupuesto
        }
      ]);
    };
    
  
    useEffect(() => {
      buscarOT();
    }, [paginaActual, busqueda, buscarOT]);    
    
  
    return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
        <h5 className="card-title">Gestion de OTs</h5>
        </div>
        <div className="card-body">
          <h5 className="card-title">Registro de OTs</h5>
          {masivo ? (
            <div>
              {registros.map((registro, index) => (
                <div className="input-group mb-2" key={index}>
                  <span className="input-group-text">Crear OT</span>
                  <input
                    className="form-control"
                    placeholder="OT"
                    value={registro.ot}
                    onChange={(e) => actualizarCampo(index, "ot", e.target.value)}
                    onPaste={(e) => handlePasteEnCampo(e, index)}
                  />
                  <input
                    className="form-control"
                    placeholder="Nombre"
                    value={registro.nombre}
                    onChange={(e) => actualizarCampo(index, "nombre", e.target.value)}
                  />
                  <input
                    className="form-control"
                    placeholder="Cliente"
                    value={registro.cliente}
                    onChange={(e) => actualizarCampo(index, "cliente", e.target.value)}
                  />
                  <input
                    className="form-control"
                    placeholder="Fecha de inicio"
                    value={registro.fecha_inicio}
                    onChange={(e) => actualizarCampo(index, "fecha_inicio", e.target.value)}
                  />
                  <input
                    className="form-control"
                    placeholder="Fecha de entrega"
                    value={registro.fecha_fin}
                    onChange={(e) => actualizarCampo(index, "fecha_fin", e.target.value)}
                  />
                  <input
                    className="form-control"
                    placeholder="Presupuesto"
                    value={registro.presupuesto}
                    onChange={(e) => actualizarCampo(index, "presupuesto", e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && index === registros.length - 1) {
                        e.preventDefault();
                        setRegistros(prev => [...prev, {
                          ot: "", nombre: "", cliente: "", fecha_inicio: "", fecha_fin: "", presupuesto: ""
                        }]);
                      }
                    }}
                  />
                  <button
                    className="btn btn-outline-danger"
                    onClick={() =>
                      setRegistros(prev => prev.filter((_, i) => i !== index))
                    }
                    disabled={registros.length === 1}
                  >
                    X
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="input-group">
              <span className="input-group-text">Crear OT</span>
              <input
                type="text"
                placeholder="OT"
                className="form-control"
                value={registros[0].ot}
                onChange={(e) => actualizarCampo(0, "ot", e.target.value)}
                onPaste={(e) => handlePasteEnCampo(e, 0)}
              />
              <input
                type="text"
                placeholder="Nombre"
                className="form-control"
                value={registros[0].nombre}
                onChange={(e) => actualizarCampo(0, "nombre", e.target.value)}
              />
              <input
                type="text"
                placeholder="Cliente"
                className="form-control"
                value={registros[0].cliente}
                onChange={(e) => actualizarCampo(0, "cliente", e.target.value)}
              />
              <input
                type="text"
                placeholder="Fecha de inicio"
                className="form-control"
                value={registros[0].fecha_inicio}
                onChange={(e) => actualizarCampo(0, "fecha_inicio", e.target.value)}
              />
              <input
                type="text"
                placeholder="Fecha de entrega"
                className="form-control"
                value={registros[0].fecha_fin}
                onChange={(e) => actualizarCampo(0, "fecha_fin", e.target.value)}
              />
              <input
                type="text"
                placeholder="Presupuesto"
                className="form-control"
                value={registros[0].presupuesto}
                onChange={(e) => actualizarCampo(0, "presupuesto", e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setMasivo(true);
                    setRegistros(prev => [prev[0], registroVacio]);
                  }
                }}
              />
            </div>
          )}
        </div>

        <div className="card-footer text-muted">
          {
            registroEditando? (
              <div>
                <button className="btn btn-warning m-2" onClick={actualizarDatos}>Actualizar</button>
                <button className="btn btn-info m-2" onClick={limpiarCampos}>Cancelar</button>
              </div>
            ) : masivo ? (
              <div>
                  <button className="btn btn-success mt-2" onClick={registrar}>
                    Registrar {registros.length} OTs
                  </button>
                  <button className="btn btn-secondary mt-2 ms-2" onClick={() => {
                    setRegistros([registroVacio]);
                    setMasivo(false);
                    }}
                  >
                    Cancelar
                  </button>
              </div>
            ) : (
              <div>
                <button className="btn btn-success m-2" onClick={registrar}>Registrar</button>
                <button className="btn btn-secondary m-2" onClick={() => {setRegistros([registroVacio]);
                setMasivo(true);}}
                >Registrar Varios</button>
              </div>
            )
          }
        </div>

      </div>
      <div className="row my-3">
        <div className="col-md-6 offset-md-3">
          <div>
            <input
              type="text"
              className="form-control"
              name='busqueda'
              autoComplete="off"
              placeholder="Buscar por numero OT, proyecto o cliente..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            {busqueda && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setBusqueda("")}
                title="Limpiar búsqueda"
              >
                <i className="bi bi-x-circle"></i>
              </button>
            )}
          </div>
        </div>
      </div>
      <table className="table table-bordered table-sm">
        <thead>
          <tr>
            <th>OT</th>
            <th>Nombre</th>
            <th>Cliente</th>
            <th>Fecha de Venta</th>
            <th>Fecha de Entrega</th>
            <th>Presupuesto</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {OTList.length === 0 ? (
            <tr>
              <td colSpan="7" className="text-center">No hay datos registrados</td>
            </tr>
          ) : (
            OTList.map((val) => (
              <tr key={val.id_ot}>
                <td>{val.ot}</td>
                <td>{val.nombre}</td>
                <td>{val.cliente}</td>
                <td>{val.fecha_inicio?.split("T")[0]}</td>
                <td>{val.fecha_fin?.split("T")[0]}</td>
                <td>${val.presupuesto}</td>
                <td>
                  <div className="btn-group">
                    <button className="btn btn-info" onClick={() => editarDatos(val)}>Editar</button>
                    <button className="btn btn-danger" onClick={() => eliminarDatos(val)}>Eliminar</button>
                    <button className="btn btn-secondary" onClick={() => editarDatos(val)}><i className="bi bi-search"></i></button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      {totalPaginas > 1 && (  
        <div className="d-flex justify-content-center my-3 flex-wrap">
          {paginaActual > 1 && (
            <button className="btn btn-outline-primary mx-1" onClick={() => setPaginaActual(1)}>
              {"<<"}
            </button>
          )}
          {getVisiblePages(paginaActual, totalPaginas).map((page) => (
            <button
              key={page}
              className={`btn mx-1 ${paginaActual === page ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setPaginaActual(page)}
            >
              {page}
            </button>
          ))}
          {paginaActual < totalPaginas && (
            <button className="btn btn-outline-primary mx-1" onClick={() => setPaginaActual(totalPaginas)}>
              {">>"}
            </button>
          )}
        </div>
      )}
    </div>
    );
  }


export default Ot