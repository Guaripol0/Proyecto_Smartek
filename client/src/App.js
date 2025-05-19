import './App.css';
import React, { useState } from 'react';
import axios from 'axios';

function App() {

  const [nombre, setNombre] = useState("");
  const [edad, setEdad] = useState(0);
  const [pais, setPais] = useState("");
  const [cargo, setCargo] = useState("");
  const [anios, setanios] = useState(0);

  const registrarDatos = () =>{
    axios.post("http://localhost:3001/create", {
      nombre: nombre,
      edad: edad,
      pais: pais,
      cargo: cargo,
      anios: anios
    }).then(()=>{
      alert("Datos registrados");
    });
  }

  return (
    <div className="App">
      <div className="datos">
        <label>Nombre: <input
        onChange={(event)=>{
          setNombre(event.target.value);
        }}
        type="text"></input></label>
        <label>Edad: <input
        onChange={(event)=>{
          setEdad(event.target.value);
        }}
        type="number"></input></label>
        <label>País: <input 
        onChange={(event)=>{
          setPais(event.target.value);
        }}
        type="text"></input></label>
        <label>Cargo: <input
        onChange={(event)=>{
          setCargo(event.target.value);
        }}
        type="text"></input></label>
        <label>Años: <input
        onChange={(event)=>{
          setanios(event.target.value);
        }}
        type="number"></input></label>
        <button onClick={registrarDatos}>Registrar</button>
      </div>
    </div>
  );
}

export default App;
