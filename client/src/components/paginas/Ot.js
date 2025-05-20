import React, { useState, useEffect, use } from 'react';
import axios from 'axios';
import 'bootstrap/dist/css/bootstrap.min.css';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const Ot = () => {
    const [nombre, setNombre] = useState("");
    const [edad, setEdad] = useState();
    const [pais, setPais] = useState("");
    const [cargo, setCargo] = useState("");
    const [anios, setanios] = useState();
    const [Id, setId] = useState();
    const [fechaInicio, setFechaInicio] = useState("");
    const [fechaFin, setFechaFin] = useState("");

      
    const [editar, setEditar] = useState(false);
    const [busqueda, setBusqueda] = useState("");
    const [empleadosList, setEmpleados] = useState([]);
  
    const registrarDatos = () =>{
      axios.post("http://localhost:3001/create", {
        nombre: nombre,
        edad: edad,
        pais: pais,
        cargo: cargo,
        anios: anios
      }).then(()=>{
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
    const actualizarDatos= () =>{
      axios.put(`http://localhost:3001/update/${Id}`, {
        nombre,
        edad,
        pais,
        cargo,
        anios
      }).then(()=>{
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
  
    const eliminarDatos = (val) => {
      if (!val.Id || isNaN(val.Id)) {
        Swal.fire("ID inválido");
        return;
      }
    
      Swal.fire({
        icon: 'warning',
        html: `¿Estás seguro de eliminar al empleado <b>${val.nombre}</b>?`,
        showCancelButton: true,
        confirmButtonText: 'Sí',
        cancelButtonText: 'No',
      }).then((result) => {
        if (result.isConfirmed) {
          axios.delete(`http://localhost:3001/delete/${val.Id}`)
            .then(() => {
              Swal.fire({
                icon: 'success',
                title: 'Empleado eliminado',
                html: `El empleado <b>${val.nombre}</b> fue eliminado correctamente.`,
                timer: 1500,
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
    
    
  
    const mostrarDatos = () =>{
      axios.get("http://localhost:3001/list").then((response)=>{
        setEmpleados(response.data);
      });
    }
  
    const limpiarCampos = () => {
      setNombre("");
      setEdad("");
      setPais("");
      setCargo("");
      setanios("");
      setId(null);
      setEditar(false);
    };
    
  
    const editarDatos = (val) =>{
        setEditar(true);
  
        setNombre(val.nombre);
        setEdad(val.edad);
        setPais(val.pais);
        setCargo(val.cargo);
        setanios(val.anios);
        setId(val.Id);
    }
  
    useEffect(() => {
      mostrarDatos();
    }, []);
  
    return (
      <div className="container">
      <div className="card text-center">
        <div className="card-header">
          Gestión de OTs
        </div>
        <div className="card-body">
          <div className="input-group">
            <span className="input-group-text">OT</span>
            <input type="text" placeholder="Nombre"
            onChange={(event)=>{
              setNombre(event.target.value);
            }}
            aria-label="Nombre" className="form-control" value={nombre}/>
            <input type="number" placeholder="Edad"        
              onChange={(event)=>{
              setEdad(event.target.value);
              }} 
            aria-label="Edad" className="form-control" value={edad ?? ""}/>
            <input type="text" placeholder="País"
              onChange={(event)=>{
              setPais(event.target.value);
              }} 
              aria-label="Pais" className="form-control" value={pais}/>
            <input type="text" placeholder="Cargo"
              onChange={(event)=>{
                setCargo(event.target.value);
              }}
              aria-label="Cargo" className="form-control" value={cargo}/>  
            <input type="number" placeholder="Años"
              onChange={(event)=>{
              setanios(event.target.value);
              }} 
              aria-label="Años" className="form-control" value={anios ?? ""}/>
            <input type="date"
              onChange={(event)=>{
              setFechaInicio(event.target.value);
              }} 
              aria-label="Fecha inicio" className="form-control" value={fechaInicio ?? ""}/>  
            <input type="date"
              onChange={(event)=>{
              setFechaFin(event.target.value);
              }} 
              aria-label="Fin" className="form-control" value={fechaFin ?? ""}/>  
          </div>
        </div>
        <div className="card-footer text-muted">
          {
            editar ? 
            <div> 
              <button className="btn btn-warning m-2" onClick={actualizarDatos}> Actualizar </button>
              <button className="btn btn-info m-2" onClick={limpiarCampos}> Cancelar </button>
            </div> 
            :<button className="btn btn-success m-2" onClick={registrarDatos}> Registrar </button>
          }
        </div>
      </div>
      <div className="row my-3">
        <div className="col-md-6 offset-md-3">
          <input
            type="text"
            className="form-control"
            placeholder="Buscar por nombre, país o cargo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
      </div>
      <table className="table table-bordered table-sm">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Nombre</th>
            <th scope="col">Edad</th>
            <th scope="col">Pais</th>
            <th scope="col">Cargo</th>
            <th scope="col">Años</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {
           empleadosList
           .filter((val) => {
             const termino = busqueda.toLowerCase();
             return (
               val.nombre.toLowerCase().includes(termino) ||
               val.pais.toLowerCase().includes(termino) ||
               val.cargo.toLowerCase().includes(termino)
             );
           })
           .map((val, index) => (
             <tr key={val.Id}>
               <th>{index + 1}</th>
               <td>{val.nombre}</td>
               <td>{val.edad}</td>
               <td>{val.pais}</td>
               <td>{val.cargo}</td>
               <td>{val.anios}</td>
               <td>
                 <div className="btn-group" role="group">
                   <button
                     className="btn btn-info"
                     onClick={() => editarDatos(val)}
                   >
                     Editar
                   </button>
                   <button
                     className="btn btn-danger"
                     onClick={() => eliminarDatos(val)}
                   >
                     Eliminar
                   </button>
                 </div>
               </td>
             </tr>
           ))       
          }
        </tbody>
      </table>
      </div>
    );
  }


export default Ot