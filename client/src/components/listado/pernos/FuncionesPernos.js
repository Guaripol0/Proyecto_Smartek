import axios from 'axios';
import Swal from 'sweetalert2';

export const registroVacio = {
	descripcion: "", tipo: "", longitud: "", cantidad: "", calidad: ""
};

export const editarDatos = (perno, setMasivo, setRegistroEditando, setRegistros)=>{
	setMasivo(false);
	setRegistroEditando(perno.id_pernos);
	setRegistros([{
		descripcion: perno.descripcion,
		tipo: perno.tipo,
		longitud: perno.longitud,
		cantidad: perno.cantidad,
		calidad: perno.calidad
	}]);
};

export const actualizarDatos = (registros, setRegistros, setRegistroEditando, registroEditando, onRegistroExitoso)=>{
	const r = registros[0];
	axios.put(`http://localhost:3001/listado/perno/update/${registroEditando}`,{
		...r,
	}).then(()=>{
		Swal.fire({icon: 'success', title: 'Perno actualizado correctamente'});
		setRegistroEditando(null);
		setRegistros([registroVacio]);
		if (onRegistroExitoso) onRegistroExitoso(); // refrescar tabla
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

export const handlePasteEnCampo = (e, startIndex = 0, setMasivo, setRegistros, registroVacio)=>{
	e.preventDefault();
	const texto = e.clipboardData.getData("Text");
	const filas = texto.trim().split("\n");

	const nuevos = filas.map((fila)=>{
		const cols = fila.split("\t");
		return{
			descripcion: cols[0]?.trim() || "",
			tipo: cols[1]?.trim() || "",
			longitud: cols[2]?.trim() || "",
			cantidad: cols[3]?.trim() || "",
			calidad: cols[4]?.trim() || ""
		};
	})
	if(filas.length > 1) setMasivo(true);

	setRegistros(prev=>{
		const actualizados = [...prev];
		while (actualizados.length < startIndex + nuevos.length){
			actualizados.push(registroVacio);
		}
		for (let i = 0; i < nuevos.length; i++){
			actualizados[startIndex + i] = nuevos[i];
		}
		return actualizados;
	})
}

export const registrar = async ({registros, equipoSeleccionado, setRegistros, setMasivo, onRegistroExitoso})=>{
	console.log("Pernos registrados:", registros);
	try{
		const res = await axios.post('http://localhost:3001/listado/create/pernos',{
			registros,
			id_equipo: equipoSeleccionado.id_equipo
		});
		console.log(res.data);


		Swal.fire({ icon:'success', title: 'Perno registrado', text: res.data});
		setRegistros([registroVacio]);
		setMasivo(false);
		if(onRegistroExitoso) onRegistroExitoso(); // refrescar tabla
	} catch(err){
		Swal.fire({icon: 'error', title: 'Error al registrar perno', text: err.response?.data || 'Error interno'});
	}
};

export const eliminarPernos = (id_pernos, onDeletesuccess) => {
	Swal.fire({
		title: '¿Estás seguro?',
		text: 'Esta acción no se puede deshacer',
		icon: 'warning',
		showCancelButton: true,
		confirmButtonColor: '#d33',
		cancelButtonColor: '#3085d6',
		confirmButtonText: 'Sí, eliminar'
	}).then(async(result)=>{
		if(result.isConfirmed){
			try{
				await axios.delete(`http://localhost:3001/listado/pernos/delete/${id_pernos}`);
				Swal.fire('Eliminado', 'El registro ha sido eliminado.', 'success');
				if(onDeletesuccess) onDeletesuccess(); // refrescar tabla
			}catch(error){
				Swal.fire('Error', 'No se pudo eliminar el registro.', 'error');
			}
		}
	});
};

export const actualizarCampo=(index, campo, value, setRegistros)=>{
	setRegistros((prev) => {
		const copia = [...prev];
		if (!copia[index]) copia[index] = { ...registroVacio };
		copia[index][campo] = value;
		return copia;
	});
}