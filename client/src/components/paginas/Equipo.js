import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import 'bootstrap/dist/css/bootstrap.min.css';
import Swal from 'sweetalert2';
import FormularioEquipo from '../equipo/FormularioEquipo';
import AccionesFormularioEquipo from '../equipo/AccionesFormularioEquipo';

const Equipo = () => {
	const registroVacio = { nro_equipo: '', nombre_equipo: '' }
	//control dinamico
	const [registros, setRegistros] = useState([registroVacio]);
	//control de paginas
	const [paginaActual]= useState(1);
	const [totalPaginas]= useState(1);
	const [limite]= useState(10);
	//control funciones
	const [registroEditando, setRegistroEditando] = useState(null);
	const [masivo, setMasivo] = useState(false);
	const [busqueda, setBusqueda] = useState("");
	const [equipoList, setEquipoList] = useState([]);

	const actualizarCampo = (index, campo, valor) => {
		setRegistros(prev => {
			const nuevos = [...prev];
			nuevos[index][campo] = valor;
			return nuevos;
		})
	}

	const handlePasteEnCampo = (e, startIndex = 0) => {
		e.preventDefault();
		const texto = e.clipboardData.getData("Text");
		const filas = texto.split("\n");

		const nuevos = filas.map((fila) => {
			const columnas = fila.split("\t");
			return {
				nro_equipo: columnas[0]?.trim() || '',
				nombre_equipo: columnas[1]?.trim() || ''
			}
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

	const validarRegistro =(reg) =>{
		const{ nro_equipo, nombre_equipo } = reg;
		if(!nro_equipo || !nombre_equipo) return "Campos incompletos";
		return null; 
	}

	const registrar = () => {
		const errores = registros.map(validarRegistro).map((err,i)=> err? `Fila ${i+1}: ${err}`: null).filter(Boolean);
			if(errores.length > 0) {
				Swal.fire({icon:'error', title:'Error de validacion', html: errores.join("br/>")});
				return;
			}
		const url= registros.length === 1 ? "/create" : "/create-multiple";
		const payload = registros.length === 1
			? {...registros[0], costo: 0, id_ot: 46}
			: registros.map(r => ({...r, costo: 0, id_ot: 46}));
		axios.post(`http://localhost:3001/equipo${url}`, payload)
			.then(()=>{
				Swal.fire({icon: 'success', title: 'Registro exitoso'});
				mostrarDatos();
				setRegistros([registroVacio]);
				setMasivo(false);
			})
			.catch(()=>{
				Swal.fire({icon: 'error', title: 'Error', text: 'Hubo un problema al registrar.'})
			});
	}

	const mostrarDatos = ()=>{};

	const limpiarCampos = () => {
		setRegistroEditando(null);
		setRegistros([registroVacio]);
		setMasivo(false);
	};

	const actualizarDatos = () => {
		const r=registros[0];
		if(validarRegistro(r)){
			Swal.fire({
				icon: 'warning',
				title: 'Campos invalidos',
				text: validarRegistro(r) 
			});
			return;
		}
		axios.put(`hhtp://localhost:3001/equipo/update/${registroEditando}`,{
			...r,
			costo: 0,
			id_ot: 46
		}).then(()=>{
			Swal.fire({
				icon: 'success',
				title: 'Equipo actualizado correcctamente'
			});
			mostrarDatos();
			limpiarCampos();
		}).catch((error)=>{
			Swal.fire({
				icon: 'error',
				title: 'Oops....',
				text: JSON.parse(JSON.stringify(error)).message === "Network Error"
				? "Error de conexión, intente más tarde"
				: JSON.parse(JSON.stringify(error)).message,
			});
		});
	};



	return (
		<div className='container'>
			<div className='card text-center'>
				<div className="card-header">
					<h5 className='card-title'>Gestión de equipos</h5>
				</div>
				<div className="card-body">
					<h5 className='card-title'>Registro de equipos</h5>
					<FormularioEquipo
						registros={registros}
						masivo={masivo}
						actualizarCampo={actualizarCampo}
						handlePasteEnCampo={handlePasteEnCampo}
						setRegistros={setRegistros}
						registroVacio={registroVacio}
					/>
				</div>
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
			</div>
		</div>
	)
}

export default Equipo