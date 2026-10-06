import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { api } from "../../../context/api";
import SelectCotizaciones from "../cotizaciones/SelectCotizaciones";
import TablaOrdenesCompra from "./TablaOrdenesCompra";
import Swal from "sweetalert2";

const toNumberSafe = (v) => {
	if (v === "" || v === null || v === undefined) return null;
	const n = Number(String(v).replace(/\./g, "").replace(",", "."));
	return Number.isFinite(n) ? n : null;
}

const toDecimalSafe = (v) => {
	if (v === "" || v === null || v === undefined) return null;
	const n = parseFloat(String(v).replace(",", "."));
	return Number.isFinite(n) ? n : null;
}

const formatLargoMM = (mm) => {
	if (!mm || mm <= 0) return "tira";
	const n = Number(mm);
	if (n < 1000) return `tira ${n}mm`;
	const m = n / 1000;
	return `tira ${m % 1 === 0 ? m : parseFloat(m.toFixed(3))}m`;
};

const TIPOS_MATERIAL = {
	ACERO: { key: "Acero", label: "PMT (Acero)", categorias: ["Perfil Acero", "Acero Redondo", "Plancha Acero", "Acero"] },
	COMPONENTE: { key: "Componente", label: "Componentes", categorias: ["Componente"] },
	PERNO: { key: "Perno", label: "Pernos", categorias: ["Pernos"] },
	ELECTRICO: { key: "Electrico", label: "Eléctrico", categorias: ["Eléctrico"] },
};

const getTipoGrupo = (row) => {
	if (row.tipo === "Acero") return "Acero";
	if (row.tipo === "Componente") return "Componente";
	if (row.tipo === "Perno") return "Perno";
	if (row.tipo === "Electrico" || row.categoria === "Eléctrico") return "Electrico";
	return row.tipo;
};


const ProveedorSearch = ({ proveedores, value, onChange, placeholder = "— Seleccionar proveedor —", hasWarning = false }) => {
	const [text, setText] = React.useState("");
	const [open, setOpen] = React.useState(false);
	const [typing, setTyping] = React.useState(false);
	const selected = proveedores.find(p => String(p.id_proveedor) === String(value));
	React.useEffect(() => {
		setText(selected ? selected.nombre : "");
		setTyping(false);
	}, [value, proveedores.length]);
	const filtered = (typing && text.trim())
		? proveedores.filter(p => p.nombre.toLowerCase().includes(text.toLowerCase()))
		: proveedores;
	return (
		<div style={{ position: "relative", flex: 1 }}>
			<input
				className={`form-control form-control-sm${hasWarning && !value ? " border-warning" : ""}`}
				placeholder={placeholder}
				value={text}
				style={{ color: '#212529', backgroundColor: '#fff' }}
				onChange={e => { setText(e.target.value); setTyping(true); setOpen(true); if (!e.target.value) onChange(null); }}
				onFocus={() => { setTyping(false); setOpen(true); }}
				onBlur={() => setTimeout(() => setOpen(false), 150)}
			/>
			{open && (
				<ul className="list-group" style={{ position:"absolute", zIndex:1055, width:"100%", maxHeight:"220px", overflowY:"auto", top:"100%", left:0, boxShadow:"0 2px 8px rgba(0,0,0,0.15)" }}>
					<li className="list-group-item list-group-item-action py-1 px-2" style={{ fontSize:"0.8rem", cursor:"pointer" }}
						onMouseDown={() => { onChange(null); setText(""); setTyping(false); setOpen(false); }}>{placeholder}</li>
					{filtered.map(p => (
						<li key={p.id_proveedor} className="list-group-item list-group-item-action py-1 px-2"
							style={{ fontSize:"0.8rem", cursor:"pointer", fontWeight: String(p.id_proveedor)===String(value)?"bold":"normal" }}
							onMouseDown={() => { onChange(p); setText(p.nombre); setTyping(false); setOpen(false); }}>
							{p.nombre}
						</li>
					))}
					{filtered.length === 0 && <li className="list-group-item py-1 px-2 text-muted" style={{ fontSize:"0.8rem" }}>Sin resultados</li>}
				</ul>
			)}
		</div>
	);
};

const OrdenesCompraMateriales = ({ proveedores, onNuevoProveedor, combinaciones: combinacionesProp, setCombinaciones: setCombinacionesProp, equiposPorOt: equiposPorOtProp, setEquiposPorOt: setEquiposPorOtProp }) => {
	const [otsDisponibles, setOtsDisponibles] = useState([]);
	const [equiposPorOtLocal, setEquiposPorOtLocal] = useState({});
	const [combinacionesLocal, setCombinacionesLocal] = useState([{ ot: null, equipo: null, }]);

	const combinaciones = combinacionesProp ?? combinacionesLocal;
	const setCombinaciones = setCombinacionesProp ?? setCombinacionesLocal;
	const equiposPorOt = equiposPorOtProp ?? equiposPorOtLocal;
	const setEquiposPorOt = setEquiposPorOtProp ?? setEquiposPorOtLocal;
	const [proveedorSel, setProveedorSel] = useState(null);
	const [formaPago, setFormaPago] = useState("");
	const [dirKey, setDirKey] = useState("taller_1");
	const [numCotizacion, setNumCotizacion] = useState("");
	const [fechaCompra, setFechaCompra] = useState(() => new Date().toISOString().slice(0, 10));
	const [fechaEntrega, setFechaEntrega] = useState("");
	const [loading, setLoading] = useState(false);
	const [modoSeleccion, setModoSeleccion] = useState('ot_equipo');
	const [terminoBusqueda, setTerminoBusqueda] = useState('');
	const [sugerencias, setSugerencias] = useState([]);
	const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
	const [busquedaMaterialActiva, setBusquedaMaterialActiva] = useState('');
	const [loadingBusqueda, setLoadingBusqueda] = useState(false);
	const [errorBusqueda, setErrorBusqueda] = useState(null);
	const debounceRef = useRef(null);
	const [generatingOC, setGeneratingOC] = useState(false);
	const [rows, setRows] = useState([]);
	const [selectedKeys, setSelectedKeys] = useState(new Set());

	const [filtroTipoMaterial, setFiltroTipoMaterial] = useState(""); 
	const [filtroEquipo, setFiltroEquipo] = useState(""); 
	const IVA_RATE = 0.19;

	useEffect(() => {
		api.get("/ot/activas")
			.then(res => setOtsDisponibles(res.data || []))
			.catch(console.error);
	}, []);

	const opcionesOt = useMemo(
		() => (otsDisponibles || []).map(ot => ({
			value: ot.id_ot,
			label: `OT ${ot.ot}`,
			raw: ot
		})),
		[otsDisponibles]
	);

	const handleOtChange = async (index, selectedOt) => {
		const nuevas = [...combinaciones];
		nuevas[index].ot = selectedOt;
		nuevas[index].equipo = null;
		setCombinaciones(nuevas);

		if (selectedOt && !equiposPorOt[selectedOt.value]) {
			try {
				const res = await api.get(`/equipo/ot/${selectedOt.value}`);
				setEquiposPorOt(prev => ({ ...prev, [selectedOt.value]: res.data || [] }));
			} catch (err) {
				console.error("Error al cargar equipos", err);
			}
		}
	};

	const handleEquipoChange = (index, selectedEquipo) => {
		const nuevas = [...combinaciones];
		nuevas[index].equipo = selectedEquipo;
		setCombinaciones(nuevas);
	}

	const agregarFilaCombo = () => {
		const ultimaOt = combinaciones[0].ot ?? null;
		setCombinaciones([...combinaciones, { ot: ultimaOt, equipo: null }]);
	};

	const eliminarFilaCombo = (index) => {
		setCombinaciones(prev => prev.filter((_, i) => i !== index));
	};

	const mapCategoriaPMT = (m) => {
		const mm = String(m ?? "").trim().toUpperCase();
		if (mm === "F") return "Perfil Acero";
		if (mm === "M") return "Acero Redondo";
		if (mm === "L") return "Plancha Acero";
		return "Acero";
	};

	const fetchAll = async (endpoint) => {
		const { data } = await api.get(endpoint);
		return data || [];
	};

	const firstId = (o, cands) => {
		for (const k of cands) {
			const v = o?.[k];
			if (v !== undefined && v !== null && v !== "") return v;
		}
		return null;
	};

	const ensureUniqueRowKeys = (arr) => {
		const seen = new Map();
		return arr.map((r, idx) => {
			const base = r.key ?? `ROW|${idx}`;
			const n = (seen.get(base) ?? 0) + 1;
			seen.set(base, n);
			return n === 1 ? r : { ...r, key: `${base}#${n}` };
		});
	};

	const equiposSeleccionados = useMemo(() => {
		const equipos = [];
		for (const combo of combinaciones) {
			if (combo.equipo) {
				equipos.push({
					id_equipo: combo.equipo.value,
					label: combo.equipo.label,
					ot: combo.ot?.label || ""
				});
			}
		}
		return equipos;
	}, [combinaciones]);

	const rowsFiltradas = useMemo(() => {
		let resultado = rows;

		if (filtroEquipo) {
			const idEquipo = Number(filtroEquipo);
			resultado = resultado.filter(r => {
				const combo = combinaciones.find(c => c.equipo?.value === idEquipo);
				return combo && r.equipo === combo.equipo.label;
			});
		}

		if (filtroTipoMaterial) {
			resultado = resultado.filter(r => getTipoGrupo(r) === filtroTipoMaterial);
		}


		// Filtro por búsqueda de material activa
		if (busquedaMaterialActiva && modoSeleccion === 'material') {
			const qm = busquedaMaterialActiva.trim().toLowerCase();
			resultado = resultado.filter(r =>
				String(r.mat_o_caract || '').toLowerCase().includes(qm)
			);
		}

		return resultado;
	}, [rows, filtroEquipo, filtroTipoMaterial, combinaciones, busquedaMaterialActiva, modoSeleccion]);

	const buscarSugerencias = useCallback((q) => {
		if (debounceRef.current) clearTimeout(debounceRef.current);
		if (!q || q.trim().length < 2) { setSugerencias([]); setMostrarSugerencias(false); return; }
		debounceRef.current = setTimeout(async () => {
			try {
				const { data } = await api.get('/oc/buscar-material', { params: { q: q.trim(), solo_cotizacion: 'true' } });
				const seen = new Set();
				const sugs = (data || [])
					.map(r => r.caracteristicas)
					.filter(v => v && !seen.has(v) && seen.add(v))
					.slice(0, 10);
				setSugerencias(sugs);
				setMostrarSugerencias(sugs.length > 0);
			} catch {}
		}, 300);
	}, []);

	const buscarPorMaterial = async (termino = null) => {
		const q = (termino ?? terminoBusqueda).trim();
		if (!q) return;
		setMostrarSugerencias(false);
		setLoadingBusqueda(true);
		setErrorBusqueda(null);
		setRows([]);
		setSelectedKeys(new Set());
		try {
			const { data } = await api.get('/oc/buscar-material', { params: { q, solo_cotizacion: 'true' } });
			const equiposMap = new Map();
			for (const it of (data || [])) {
				if (!equiposMap.has(it.id_equipo)) {
					equiposMap.set(it.id_equipo, {
						ot: { value: it.id_ot, label: `OT ${it.ot}`, raw: { id_ot: it.id_ot, ot: it.ot } },
						equipo: { value: it.id_equipo, label: `${it.nro_equipo} - ${it.nombre_equipo}`, raw: { id_equipo: it.id_equipo } }
					});
				}
			}
			if (equiposMap.size === 0) {
				setErrorBusqueda('No hay materiales en cotización con ese nombre en las OTs activas.');
				return;
			}
			const combinacionesMaterial = Array.from(equiposMap.values());
			setBusquedaMaterialActiva(q);
			await generarTablaOC(combinacionesMaterial);
		} catch (e) {
			setErrorBusqueda('Error al buscar materiales.');
		} finally {
			setLoadingBusqueda(false);
		}
	};

	const generarTablaOC = async (combinacionesParam = null) => {
		const combs = combinacionesParam ?? combinaciones;
		setLoading(true);
		setSelectedKeys(new Set());
		setFiltroEquipo("");
		setFiltroTipoMaterial("");

		try {
			const equiposSel = combs.map(c => c?.equipo?.value).filter(Boolean);
			if (equiposSel.length === 0) {
				setRows([]);
				setLoading(false);
				return;
			}

			const resultados = [];
			const compradoPmtPorEquipo = new Map();
			const compradoPlanchaPorEquipo = new Map();
			const compradoComponentePorEquipo = new Map();
			const compradoPernoPorEquipo = new Map();

			for (const id_equipo of equiposSel) {
				const combo = combs.find(c => c?.equipo?.value === id_equipo);
				const otObj = combo?.ot;
				const equipoObj = combo?.equipo;

				const [pmt, componentes, pernos, electricos] = await Promise.all([
					fetchAll(`/listado/pmt/${id_equipo}/all`),
					fetchAll(`/listado/componentes/${id_equipo}/all`),
					fetchAll(`/listado/pernos/${id_equipo}/all`),
					fetchAll(`/listado/electricos/${id_equipo}/all`),
				]);

				const [mapCompradoPmt, mapCompradoPlancha, mapCompradoComponente, mapCompradoPerno] = await Promise.all([
					api.get("/oc/comprado-por-pmt", { params: { id_equipo } })
						.then(r => r.data)
						.catch(() => ({})),
					api.get("/oc/comprado-por-plancha", { params: { id_equipo } })
						.then(r => r.data)
						.catch(() => ({})),
					api.get("/oc/comprado-por-componente", { params: { id_equipo } })
						.then(r => r.data)
						.catch(() => ({})),
					api.get("/oc/comprado-por-perno", { params: { id_equipo } })
						.then(r => r.data)
						.catch(() => ({})),
				]);

				compradoPmtPorEquipo.set(id_equipo, mapCompradoPmt);
				compradoPlanchaPorEquipo.set(id_equipo, mapCompradoPlancha);
				compradoComponentePorEquipo.set(id_equipo, mapCompradoComponente);
				compradoPernoPorEquipo.set(id_equipo, mapCompradoPerno);

				resultados.push({
					ot: otObj?.label ?? "",
					id_ot: otObj?.value ?? null,
					equipo: equipoObj?.label ?? "",
					id_equipo,
					pmt,
					componentes,
					pernos,
					electricos,
				});
			}

			const grupos = new Map();
			const gruposM = new Map(); 
			for (const r of resultados) {
				const mapComprado = compradoPmtPorEquipo.get(r.id_equipo) || {};
				const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';

				for (const p of r.pmt) {
					if (!elegible(String(p?.estado_compra ?? ''))) continue;

					const mat = String(p?.material ?? "").trim().toUpperCase();
					if (mat !== "F" && mat !== "M") continue;

					const car = String(p?.caracteristicas ?? "").trim();
					const largo = Number(p?.largo ?? 0) || 0;
					const req = Number(p?.requerido ?? 1) || 1;

					const pmtId = firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_pmt_mh", "id_material", "id_listado"]);
					const comprado = Number(mapComprado[String(pmtId)] || 0);
					const pendiente = Math.max(0, req - comprado);
					if (pendiente <= 0) continue;

				const key = mat === "M"
					? `${r.id_equipo}||M||${car}||${largo}`
					: `${r.id_equipo}||${mat}||${car}`;
					
					const targetMap = mat === "M" ? gruposM : grupos;
					const prev = targetMap.get(key) ?? {
						id_equipo: r.id_equipo,
						id_ot: r.id_ot,
						ot: r.ot,
						equipo: r.equipo,
						material: mat,
						caracteristicas: car,
						largo_total_mm: 0,
						largo_item_mm: mat === "M" ? largo : null,
						cantidad_pendiente: 0,
						ids: new Set(),
					};
					prev.largo_total_mm += largo * pendiente;
					if (mat === "M") prev.cantidad_pendiente += pendiente;
					if (pmtId) prev.ids.add(Number(pmtId));
					targetMap.set(key, prev);
				}
			}

			const pmtFRows = Array.from(grupos.values()).map(g => {
				const barras_6m = Math.ceil(g.largo_total_mm / 6000);
				return {
					key: `OC-PMTG|${g.id_equipo}|${g.material}|${g.caracteristicas}`,
					ot: g.ot,
					equipo: g.equipo,
					tipo: "Acero",
					categoria: mapCategoriaPMT(g.material),
					mat_o_caract: g.caracteristicas,
					cantidad: barras_6m,
					unidad: "barra 6m",
					precio_unit: "",
					precio_total: "",
					kg_total: "",
					precio_kg: "",
					ops: Array.from(g.ids).map(id => ({ table: "pmt", id })),
					_isPMTGroup: true,
				};
			});


			const calcularLargoTira = (largo_mm) => {
				const metrosExactos = largo_mm / 1000;
				const metrosRedondeados = Math.ceil(metrosExactos);
				const metrosConMargen = (largo_mm % 1000 === 0) ? metrosRedondeados + 1 : metrosRedondeados;
				return Math.min(metrosConMargen, 6) * 1000; 
			};

			const pmtMRows = Array.from(gruposM.values()).map(g => {
				const largo_exacto_mm = g.largo_item_mm || 0;
				const largo_metro_mm = calcularLargoTira(largo_exacto_mm > 0 ? largo_exacto_mm : g.largo_total_mm);
				const cantidad_exacta = g.cantidad_pendiente || 0;
				
				return {
					key: `OC-PMTM|${g.id_equipo}|${g.material}|${g.caracteristicas}|${largo_exacto_mm}`,
					ot: g.ot,
					equipo: g.equipo,
					tipo: "Acero",
					categoria: mapCategoriaPMT(g.material),
					mat_o_caract: g.caracteristicas,
					cantidad: cantidad_exacta,
					unidad: formatLargoMM(largo_exacto_mm),
					precio_unit: "",
					precio_total: "",
					kg_total: "",
					precio_kg: "",
					ops: Array.from(g.ids).map(id => ({ table: "pmt", id })),
					_isTiraM: true,
					_largoExacto: true,
					largo_total_mm: g.largo_total_mm,
					largo_tira_mm: largo_exacto_mm,
					largo_tira_mm_original: largo_exacto_mm,
					largo_tira_mm_metro: largo_metro_mm,
					cantidad_original: cantidad_exacta,
				};
			});

			const pmtFMRows = [...pmtFRows, ...pmtMRows];

			const pmtsOtros = [];
			for (const r of resultados) {
				const mapComprado = compradoPmtPorEquipo.get(r.id_equipo) || {};
				const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';
				const pmtCot = (r.pmt || []).filter(x => elegible(x?.estado_compra));

				pmtCot.forEach((p) => {
					const mat = String(p?.material ?? "").trim().toUpperCase();
					if (mat === "F" || mat === "M" || mat === "L") return;

					const cantidadRequerida = Number(p?.requerido ?? 1);
					const idPMT = firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_pmt_mh", "id_material"]);
					const yaComprado = Number(mapComprado[String(idPMT)] || 0);
					const pendiente = Math.max(0, cantidadRequerida - yaComprado);

					const listIdPmt = firstId(p, ["id_listado", "id_listado_pmt"]);

					pmtsOtros.push({
						key: `OC-PMT|${r.id_equipo}|${idPMT}${listIdPmt ? `|L${listIdPmt}` : ""}`,
						ot: r.ot,
						equipo: r.equipo,
						tipo: "Acero",
						categoria: mapCategoriaPMT(mat),
						mat_o_caract: p?.caracteristicas ?? "",
						cantidad: pendiente,
						unidad: "",
						precio_unit: "",
						precio_total: "",
						kg_total: "",
						precio_kg: "",
						ops: [{ table: "pmt", id: idPMT }],
						cantidad_original: pendiente,
					});
				});
			}

			const compRows = [];
			for (const r of resultados) {
				const mapComprado = compradoComponentePorEquipo.get(r.id_equipo) || {};
				const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';
				(r.componentes || [])
					.filter(x => elegible(x?.estado_compra))
					.forEach((c, i) => {
						const anyId = firstId(c, ["id", "id_componente", "id_listado_componente"]) ?? `${r.id_equipo}-COMP-${i}`;
						const listIdComp = firstId(c, ["id_listado", "id_listado_componente"]);
						const cantidadRequerida = Number(c?.cantidad ?? 1);
						const yaComprado = Number(mapComprado[String(anyId)] || 0);
						const pendiente = Math.max(0, cantidadRequerida - yaComprado);

						if (pendiente <= 0) return;

						compRows.push({
							key: `OC-COMP|${r.id_equipo}|${anyId}${listIdComp ? `|L${listIdComp}` : ""}`,
							ot: r.ot,
							equipo: r.equipo,
							tipo: "Componente",
							categoria: c?.categoria ?? c?.uso ?? "Componente",
							mat_o_caract: c?.material ?? "",
							cantidad: pendiente,
							unidad: c?.unidad ?? "",
							precio_unit: "",
							precio_total: "",
							ops: [{ table: "componente", id: anyId }],
							cantidad_original: pendiente,
						});
					});
			}

			const electricoRows = [];
			for (const r of resultados) {
				const mapComprado = compradoComponentePorEquipo.get(r.id_equipo) || {};
				const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';
				(r.electricos || [])
					.filter(x => elegible(x?.estado_compra))
					.forEach((c, i) => {
						const anyId = firstId(c, ["id", "id_componente", "id_listado_componente"]) ?? `${r.id_equipo}-ELEC-${i}`;
						const listIdComp = firstId(c, ["id_listado", "id_listado_componente"]);
						const cantidadRequerida = Number(c?.cantidad ?? 1);
						const yaComprado = Number(mapComprado[String(anyId)] || 0);
						const pendiente = Math.max(0, cantidadRequerida - yaComprado);

						if (pendiente <= 0) return;

						electricoRows.push({
							key: `OC-ELEC|${r.id_equipo}|${anyId}${listIdComp ? `|L${listIdComp}` : ""}`,
							ot: r.ot,
							equipo: r.equipo,
							tipo: "Electrico",
							categoria: "Eléctrico",
							mat_o_caract: c?.material ?? "",
							cantidad: pendiente,
							unidad: c?.unidad ?? "",
							precio_unit: "",
							precio_total: "",
							ops: [{ table: "componente", id: anyId }],
							cantidad_original: pendiente,
						});
					});
			}

			const pernosRows = [];
			for (const r of resultados) {
				const mapComprado = compradoPernoPorEquipo.get(r.id_equipo) || {};
				const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';
				(r.pernos || [])
					.filter(x => elegible(x?.estado_compra))
					.forEach((pe, i) => {
						const pernoId = firstId(pe, ["id_pernos", "id", "id_listado_perno"]);
						const pernoIdNum = pernoId && !isNaN(Number(pernoId)) ? Number(pernoId) : null;
						const listIdPerno = firstId(pe, ["id_listado", "id_listado_perno"]);
						if (!pernoIdNum) {
							console.warn('⚠️ Perno sin ID:', pe);
							return;
						}

						const cantidadRequerida = Number(pe?.cantidad ?? 1);
						const yaComprado = Number(mapComprado[String(pernoIdNum)] || 0);
						const pendiente = Math.max(0, cantidadRequerida - yaComprado);
						if (pendiente <= 0) return;

						const descripcion = pe?.descripcion ?? "";
						const calidad = pe?.calidad ?? "";
						const matOCaract = calidad 
							? `${descripcion}${descripcion && calidad ? " - " : ""}${calidad}` 
							: descripcion;

						pernosRows.push({
							key: `OC-PERN|${r.id_equipo}|${pernoIdNum ?? `GEN-${i}`}`,
							ot: r.ot,
							equipo: r.equipo,
							tipo: "Perno",
							categoria: pe?.tipo ?? "Pernos", 
							mat_o_caract: matOCaract,
							cantidad: pendiente,
							unidad: pe?.longitud ?? "", 
							precio_unit: "",
							precio_total: "",
							ops: pernoIdNum ? [{ table: "pernos", id: pernoIdNum }] : [],
							id_pernos: pernoIdNum,
							cantidad_original: pendiente,
						});
					});
			}

			const planchasRows = [];
			for (const r of resultados) {
				const { data: dataPl } = await api.get("/cotizacion/planchas", {
					params: { id_ot: r.id_ot, id_equipo: r.id_equipo, estado: "abierta" },
				});
				const planchas = dataPl?.data ?? [];
				const mapCompradoPlancha = compradoPlanchaPorEquipo.get(r.id_equipo) || {};

				for (const p of planchas) {
					const compradoPl = Number(mapCompradoPlancha[String(p.id_cotiz_plancha)] || 0);
					const pendientePl = Math.max(0, Number(p.cantidad) - compradoPl);
					if (pendientePl <= 0) continue;

					planchasRows.push({
						key: `OC-PLANCHA|${p.id_cotiz_plancha}`,
						ot: r.ot,
						equipo: r.equipo,
						tipo: "Acero",
						categoria: "Plancha Acero",
						mat_o_caract: `${p.espesor_label} — ${p.ancho_mm} x ${p.alto_mm} mm`,
						cantidad: pendientePl,
						unidad: "plancha",
						precio_unit: "",
						precio_total: "",
						kg_total: "",
						precio_kg: "",
						ops: (p.ids_pmt || []).map(id => ({ table: "pmt", id })),
						_isPlancha: true,
						ancho_mm: p.ancho_mm,
						alto_mm: p.alto_mm,
						espesor_label: p.espesor_label,
						ancho_mm_original: p.ancho_mm,
						alto_mm_original: p.alto_mm,
						ref_cotiz_plancha: p.id_cotiz_plancha,
						cantidad_original: pendientePl,
					});
				}
			}

			const addMaxOriginal = (arr) => arr.map(r => ({
				...r,
				cantidad_original: Number(r.cantidad) || 1,
			}));

			setRows(
				ensureUniqueRowKeys(
					addMaxOriginal([
						...pmtFMRows,
						...pmtsOtros,
						...compRows,
						...electricoRows,
						...pernosRows,
						...planchasRows,
					])
				)
			);
		} catch (e) {
			console.error(e);
			await Swal.fire({
				icon: 'error',
				title: 'Error al cargar materiales',
				text: "No se pudo cargar los materiales en 'En Cotización'."
			})
		} finally {
			setLoading(false);
		}
	};

	const setRowField = (key, field, rawValue) => {
		setRows(prev => prev.map(r => {
			if (r.key !== key) return r;

			const dimsUnchanged = r._isPlancha &&
				Number(r.ancho_mm) === Number(r.ancho_mm_original) &&
				Number(r.alto_mm) === Number(r.alto_mm_original);

			if (field === "_toggleModo" && r._isTiraM) {
				if (rawValue === "metro") {
					const largoMetro = r.largo_tira_mm_metro || 6000;
					const nuevaCantidad = largoMetro > 0 ? Math.ceil(r.largo_total_mm / largoMetro) : r.cantidad;
					return {
						...r,
						_largoExacto: false,
						largo_tira_mm: largoMetro,
						cantidad: nuevaCantidad,
						unidad: `barra ${largoMetro / 1000}m`,
					};
				} else {
					const largoExacto = r.largo_tira_mm_original || r.largo_tira_mm;
					const cantidadOriginal = r.cantidad_original || 1;
					return {
						...r,
						_largoExacto: true,
						largo_tira_mm: largoExacto,
						cantidad: cantidadOriginal,
						unidad: formatLargoMM(largoExacto),
					};
				}
			}

			if (field === "largo_tira_mm" && r._isTiraM) {
				const nuevoLargo = Number(rawValue) || 1;
				const largoValidado = r._largoExacto
					? Math.max(1, nuevoLargo)
					: Math.max(1000, Math.min(6000, nuevoLargo));
				const nuevaCantidad = largoValidado > 0
					? Math.ceil(r.largo_total_mm / largoValidado)
					: r.cantidad;
				const nuevaUnidad = r._largoExacto
					? formatLargoMM(largoValidado)
					: `barra ${largoValidado / 1000}m`;
				return {
					...r,
					largo_tira_mm: largoValidado,
					cantidad: nuevaCantidad,
					unidad: nuevaUnidad,
				};
			}

			if (field === "cantidad") {
				const n = Number(rawValue);
				const isDecimalType = r.tipo === "Componente" || r.tipo === "Perno" || r.tipo === "Electrico";
				const minVal = isDecimalType ? 0.001 : 1;
				let cantidad;
				if (r._isPlancha) {
					if (dimsUnchanged) {
						const max = Number(r.cantidad_original ?? r.cantidad ?? 0);
						cantidad = Number.isFinite(n) ? Math.max(1, Math.min(n, max || n)) : "";
					} else {
						cantidad = Number.isFinite(n) ? Math.max(1, n) : "";
					}
				} else if (r._isTiraM) {
					cantidad = Number.isFinite(n) ? Math.max(1, n) : "";
				} else {
					const max = Number(r.cantidad_original ?? r.cantidad ?? 0);
					cantidad = Number.isFinite(n) ? Math.max(minVal, Math.min(n, max || n)) : "";
				}
				const next = { ...r, cantidad };
				const q = Number(next.cantidad) || 0;
				const pu = Number(next.precio_unit) || 0;
				return { ...next, precio_total: Math.round(q * pu) };
			}

			if (field === "ancho_mm" || field === "alto_mm") {
				const next = { ...r, [field]: Number(rawValue) || "" };
				if (next._isPlancha) {
					const a = Number(next.ancho_mm) || 0;
					const b = Number(next.alto_mm) || 0;
					const esp = String(next.espesor_label || "").trim();
					next.mat_o_caract = `${esp} — ${a} x ${b} mm`;

					const nowUnchanged =
						Number(next.ancho_mm) === Number(next.ancho_mm_original) &&
						Number(next.alto_mm) === Number(next.alto_mm_original);
					if (nowUnchanged) {
						const max = Number(next.cantidad_original ?? next.cantidad ?? 0);
						if (Number(next.cantidad) > max) next.cantidad = max;
					}
				}
				return next;
			}

			if (field === "precio_unit") {
				const pu = toNumberSafe(rawValue) ?? 0;
				const q = toDecimalSafe(r.cantidad) ?? 0;
				const pt = Math.round(q * pu);
				const kg = toDecimalSafe(r.kg_total);
				const precio_kg = (kg != null && kg > 0 && pt > 0) ? Math.ceil(pt / kg) : r.precio_kg;
				return { ...r, precio_unit: pu, precio_total: pt, precio_kg };
			}

			if (field === "precio_total" || field === "kg_total") {
				const next = { ...r, [field]: rawValue };
				const pt = toNumberSafe(next.precio_total) ?? 0;
				const kg = toDecimalSafe(next.kg_total);
				if (pt > 0 && kg != null && kg > 0) {
					next.precio_kg = Math.ceil(pt / kg);
				}

				return next;
			}

			return { ...r, [field]: rawValue };
		}));
	};

	const clearSelection = () => setSelectedKeys(new Set());

	const seleccionadas = useMemo(
		() => rowsFiltradas.filter(r => selectedKeys.has(r.key)),
		[rowsFiltradas, selectedKeys]
	);

	const totalSeleccion = useMemo(
		() => seleccionadas.reduce((acc, r) => acc + (Number(r.precio_total) || 0), 0),
		[seleccionadas]
	);

	const netoSel = totalSeleccion;
	const ivaSel = Math.round(netoSel * IVA_RATE);
	const totalSel = netoSel + ivaSel;

	const tiposMezclados = useMemo(() => {
		if (seleccionadas.length === 0) return null;
		const tipos = new Set(seleccionadas.map(r => getTipoGrupo(r)));
		if (tipos.size > 1) {
			return Array.from(tipos);
		}
		return null;
	}, [seleccionadas]);

	const tipoOCSeleccionada = useMemo(() => {
		if (seleccionadas.length === 0) return null;
		const primerTipo = getTipoGrupo(seleccionadas[0]);
		return primerTipo;
	}, [seleccionadas]);

	const mostrarColumnaKG = tipoOCSeleccionada === "Acero" || tipoOCSeleccionada === null;

	const generarOC = async () => {
		if (generatingOC) return;

		if (!proveedorSel) {
			await Swal.fire({
				icon: 'warning',
				title: 'Falta información',
				text: 'Debes seleccionar un proveedor.',
			});
			return;
		}
		if (seleccionadas.length === 0) {
			await Swal.fire({
				icon: 'warning',
				title: 'Sin items seleccionados',
				text: 'Selecciona al menos un ítem para generar la OC.'
			});
			return;
		}

		if (tiposMezclados) {
			await Swal.fire({
				icon: 'error',
				title: 'Tipos de material mezclados',
				html: `No se pueden mezclar diferentes tipos de materiales en una misma OC.<br><br>
					<strong>Tipos seleccionados:</strong><br>
					${tiposMezclados.map(t => `• ${TIPOS_MATERIAL[t.toUpperCase()]?.label || t}`).join('<br>')}
					<br><br>
					Por favor, selecciona solo un tipo de material y genera OCs separadas para cada tipo.`,
			});
			return;
		}

		for (const r of seleccionadas) {
			const cant = toDecimalSafe(r.cantidad);
			if (cant == null || cant <= 0) {
				await Swal.fire({
					icon: 'error',
					title: 'Cantidad inválida',
					text: 'Hay filas sin cantidad válida.',
				});
				return;
			}
			const pu = toNumberSafe(r.precio_unit);
			const pt = toNumberSafe(r.precio_total);
			if (pu == null && pt == null) {
				await Swal.fire({
					icon: 'error',
					title: 'Falta precio',
					text: 'Hay filas sin precio. Completa precio unitario.',
				});
				return;
			}
			if (r._isPlancha) {
				const ancho = toNumberSafe(r.ancho_mm);
				const alto = toNumberSafe(r.alto_mm);
				if (ancho == null || alto == null || ancho <= 0 || alto <= 0) {
					await Swal.fire({
						icon: 'error',
						title: 'Dimensiones inválidas',
						text: 'Plancha sin dimensiones válidas (Ancho/Alto).',
					});
					return;
				}
				if (!r.espesor_label) {
					await Swal.fire({
						icon: 'error',
						title: 'Falta espesor',
						text: 'Plancha sin espesor (PL xx).',
					});
					return;
				}
			}
			if (r.tipo === "Acero") {
				const kgTotal = toDecimalSafe(r.kg_total);
				const precioKg = toNumberSafe(r.precio_kg);
				if (kgTotal == null || kgTotal <= 0) {
					await Swal.fire({
						icon: 'error',
						title: 'Falta Kg Total',
						html: `<p>El material de acero:</p>
							   <p><b>"${r.mat_o_caract || 'Sin descripción'}"</b></p>
							   <p>No tiene <b>Kg Total</b> ingresado.</p>
							   <p class="text-muted small">Este campo es obligatorio para materiales PMT/Acero y se usa para calcular el $/Kg.</p>`,
					});
					return;
				}
			}
		}

		const norm = (v) => (toDecimalSafe(v) ?? 0);

		const items = seleccionadas.map(r => {
			const esPlancha = !!r._isPlancha;
			const tipoPayload =
				r.tipo === "Perno" ? "perno" :
					r.tipo === "Componente" ? "componente" :
						r.tipo === "Electrico" ? "componente" :
							"pmt";

			const idsAsociados =
				(r._isPMTGroup || r._isTiraM) ? (r.ops || []).map(op => Number(op.id)) :
					esPlancha ? (r.ops || []).map(op => Number(op.id)) :
						undefined;

			const idItem = (r._isPMTGroup || r._isTiraM || esPlancha)
				? null
				: (r.ops?.[0]?.id ?? null);

			const esAcero = r.tipo === "Acero";

			return {
				tipo: tipoPayload,
				id_item: idItem != null ? Number(idItem) : null,
				ids_asociados: idsAsociados,
				ot: r.ot,
				equipo: r.equipo,
				categoria: r.categoria,
				mat_o_caract: r.mat_o_caract || "",
				unidad: r.unidad || "",
				cantidad: norm(r.cantidad),
				precio_unit: toNumberSafe(r.precio_unit) ?? (norm(r.precio_total) / (norm(r.cantidad) || 1)),
				precio_total: Math.round(norm(r.precio_total) || (norm(r.precio_unit) * norm(r.cantidad))),
				kg_total: esAcero ? toDecimalSafe(r.kg_total) : null,
				precio_kg: esAcero ? toNumberSafe(r.precio_kg) : null,
				ancho_mm: esPlancha ? toNumberSafe(r.ancho_mm) : null,
				alto_mm: esPlancha ? toNumberSafe(r.alto_mm) : null,
				espesor_label: esPlancha ? (r.espesor_label || null) : null,
				ref_cotiz_plancha: esPlancha ? (r.ref_cotiz_plancha || null) : null,
				largo_tira_mm: r._isTiraM ? (Number(r.largo_tira_mm) || 6000) : null,
			};
		});

		const payload = {
			id_proveedor: proveedorSel.id_proveedor,
			fecha_compra: fechaCompra,
			fecha_entrega: fechaEntrega || null,
			num_cotizacion: numCotizacion,
			forma_pago: formaPago,
			dir_key: dirKey,
			items,
			usar_template_servicio: tipoOCSeleccionada !== "Acero",
		};

		setGeneratingOC(true);

		try {
			const { data } = await api.post("/oc/create", payload);

			const resp = await api.get(`/oc/${data?.id_oc}/pdf`, {
				responseType: "blob",
				params: { dir: dirKey },
			});

			const blob = new Blob([resp.data], { type: 'application/pdf' });
			const url = window.URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = `${data.numero_oc} ${(proveedorSel?.nombre || "").toUpperCase()}.pdf`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			window.URL.revokeObjectURL(url);

			const num = data?.numero_oc ?? "(sin número)";
			const neto = data?.neto ?? 0;
			const iva = data?.iva_monto ?? 0;
			const tot = data?.total ?? 0;

			await Swal.fire({
				icon: "success",
				title: "OC creada",
				html: `
						<div style="font-size:1.05rem">Nº <b>${num}</b></div>
						<div class="mt-2" style="text-align:left">
							<div><b>Neto:</b> ${neto.toLocaleString("es-CL")}</div>
							<div><b>IVA (19%):</b> ${iva.toLocaleString("es-CL")}</div>
							<hr style="margin:6px 0" />
							<div><b>Total:</b> ${tot.toLocaleString("es-CL")}</div>
						</div>`,
				timer: 4000,
				timerProgressBar: true,
				showConfirmButton: false,
			});

			await generarTablaOC();
			clearSelection();
		} catch (e) {
			console.error(e);
			let msg = "Error desconocido";
			try {
				if (e?.response?.data instanceof Blob) {
					msg = await e.response.data.text();
				} else if (typeof e?.response?.data === "string") {
					msg = e.response.data;
				}
			} catch { }

			await Swal.fire({
				icon: "error",
				title: "No se pudo crear la OC",
				text: msg,
			});
		} finally {
			setGeneratingOC(false);
		}
	};

	const conteosPorTipo = useMemo(() => {
		const conteos = { Acero: 0, Componente: 0, Perno: 0, Electrico: 0 };
		for (const r of rows) {
			const tipo = getTipoGrupo(r);
			if (conteos[tipo] !== undefined) conteos[tipo]++;
		}
		return conteos;
	}, [rows]);

	return (
		<>
			<div className="row g-2 align-items-end mb-3">
				<div className="col" style={{ maxWidth: "400px" }}>
					<label className="form-label small">Proveedor *</label>
					<div className="input-group input-group-sm">
						<ProveedorSearch
							proveedores={proveedores}
							value={proveedorSel?.id_proveedor ?? ""}
							onChange={(sel) => {
								setProveedorSel(sel || null);
								setFormaPago(sel?.forma_pago || "");
							}}
							placeholder="— Seleccionar proveedor —"
						/>
						<button
							type="button"
							className="btn btn-outline-primary"
							onClick={onNuevoProveedor}
						>
							+ Nuevo
						</button>
					</div>
				</div>

				<div className="col" style={{ maxWidth: "200px" }}>
					<label className="form-label small">Forma de Pago</label>
					<input 
						type="text"
						className="form-control form-control-sm"
						value={formaPago}
						onChange={(e) => setFormaPago(e.target.value)}
					/>
				</div>

				<div className="col" style={{ maxWidth: "200px" }}>
					<label className="form-label">Dirección de despacho</label>
					<select
						className="form-select form-select-sm"
						value={dirKey}
						onChange={(e) => setDirKey(e.target.value)}
					>
						<option value="taller_1">Parque industrial</option>
						<option value="taller_2">Villa italia</option>
					</select>
				</div>

				<div className="col" style={{ maxWidth: "200px" }}>
					<label className="form-label">N° cotización</label>
					<input
						type="text"
						className="form-control form-control-sm"
						value={numCotizacion}
						onChange={(e) => setNumCotizacion(e.target.value)}
					/>
				</div>

				<div className="col" style={{ maxWidth: "150px" }}>
					<label className="form-label">Fecha de compra</label>
					<input
						type="date"
						className="form-control form-control-sm"
						value={fechaCompra}
						onChange={(e) => setFechaCompra(e.target.value)}
					/>
				</div>

				<div className="col" style={{ maxWidth: "150px" }}>
					<label className="form-label">Fecha est. entrega</label>
					<input
						type="date"
						className="form-control form-control-sm"
						value={fechaEntrega}
						min={fechaCompra}
						onChange={(e) => setFechaEntrega(e.target.value)}
					/>
				</div>
			</div>

			<div className="d-flex gap-2 mb-3 align-items-center">
				<span className="small text-muted me-1">Buscar por:</span>
				<button
					className={`btn btn-sm ${modoSeleccion === 'ot_equipo' ? 'btn-primary' : 'btn-outline-primary'}`}
					onClick={() => { setModoSeleccion('ot_equipo'); setBusquedaMaterialActiva(''); setSugerencias([]); setMostrarSugerencias(false); setErrorBusqueda(null); setRows([]); setSelectedKeys(new Set()); }}
				>
					OT / Equipo
				</button>
				<button
					className={`btn btn-sm ${modoSeleccion === 'material' ? 'btn-primary' : 'btn-outline-primary'}`}
					onClick={() => { setModoSeleccion('material'); setRows([]); setSelectedKeys(new Set()); setBusquedaMaterialActiva(''); }}
				>
					<i className="bi bi-search me-1"></i>Material
				</button>
			</div>

			{modoSeleccion === 'material' && (
				<div className="mb-3">
					<div className="position-relative">
						<div className="d-flex gap-2 align-items-center">
							<div className="flex-grow-1 position-relative">
								<label className="form-label small mb-1">
									Buscar material <span className="badge bg-info text-dark">En cotización</span> en todas las OTs activas
								</label>
								<input
									type="text"
									className="form-control form-control-sm"
									placeholder="Ej: tubular 100x100x4, perno M12..."
									value={terminoBusqueda}
									autoComplete="off"
									onChange={e => { setTerminoBusqueda(e.target.value); buscarSugerencias(e.target.value); }}
									onKeyDown={e => { if (e.key === 'Enter') buscarPorMaterial(); if (e.key === 'Escape') setMostrarSugerencias(false); }}
									onBlur={() => setTimeout(() => setMostrarSugerencias(false), 150)}
									onFocus={() => sugerencias.length > 0 && setMostrarSugerencias(true)}
								/>
								{mostrarSugerencias && sugerencias.length > 0 && (
									<ul className="list-group position-absolute w-100 shadow-sm" style={{ zIndex: 1050, top: '100%', maxHeight: '220px', overflowY: 'auto' }}>
										{sugerencias.map((s, i) => (
											<li key={i} className="list-group-item list-group-item-action py-1 px-2"
												style={{ cursor: 'pointer', fontSize: '0.82rem' }}
												onMouseDown={() => { setTerminoBusqueda(s); setMostrarSugerencias(false); buscarPorMaterial(s); }}
											>
												{s}
											</li>
										))}
									</ul>
								)}
							</div>
							<div className="d-flex gap-2 align-items-end" style={{ paddingTop: '22px' }}>
								<button className="btn btn-primary btn-sm" onClick={() => buscarPorMaterial()} disabled={loadingBusqueda || terminoBusqueda.trim().length < 2}>
									{loadingBusqueda ? <><span className="spinner-border spinner-border-sm me-1" />Buscando...</> : <><i className="bi bi-search me-1" />Buscar</>}
								</button>
								{(busquedaMaterialActiva || terminoBusqueda) && (
									<button className="btn btn-outline-secondary btn-sm" onClick={() => { setTerminoBusqueda(''); setBusquedaMaterialActiva(''); setSugerencias([]); setMostrarSugerencias(false); setRows([]); setSelectedKeys(new Set()); setErrorBusqueda(null); }}>
										Limpiar
									</button>
								)}
							</div>
						</div>
					</div>
					{errorBusqueda && <div className="alert alert-danger py-2 mt-2 small">{errorBusqueda}</div>}
					{busquedaMaterialActiva && !loadingBusqueda && (
						<div className="mt-2 small text-muted">
							Mostrando materiales <span className="badge bg-info text-dark">En cotización</span> para: <strong>"{busquedaMaterialActiva}"</strong>
							{rows.length > 0 && <> — <span className="text-success">{rowsFiltradas.length} ítems encontrados</span></>}
						</div>
					)}
				</div>
			)}
					{!loadingBusqueda && terminoBusqueda.trim().length >= 2 && !errorBusqueda && (
						<div className="alert alert-info py-2 mt-2 small">No hay materiales en cotización con ese nombre en las OTs activas.</div>
					)}

			{modoSeleccion === 'ot_equipo' && (
				<>
			{combinaciones.length > 0 && (
				<SelectCotizaciones
					index={0}
					ot={combinaciones[0].ot}
					equipo={combinaciones[0].equipo}
					opcionesOt={opcionesOt}
					opcionesEquipo={
						combinaciones[0].ot
							? (equiposPorOt[combinaciones[0].ot.value] || []).map(eq => ({
								value: eq.id_equipo,
								label: `${eq.nro_equipo} - ${eq.nombre_equipo}`,
								raw: eq
							}))
							: []
					}
					onChangeOt={handleOtChange}
					onChangeEquipo={handleEquipoChange}
					onAgregar={agregarFilaCombo}
					mostrarAgregar={true}
				/>
			)}

			{combinaciones.slice(1).map((combo, i) => (
				<SelectCotizaciones
					key={i + 1}
					index={i + 1}
					ot={combo.ot}
					equipo={combo.equipo}
					opcionesOt={opcionesOt}
					opcionesEquipo={
						combo.ot
							? (equiposPorOt[combo.ot.value] || []).map(eq => ({
								value: eq.id_equipo,
								label: `${eq.nro_equipo} - ${eq.nombre_equipo}`,
								raw: eq
							}))
							: []
					}
					onChangeOt={handleOtChange}
					onChangeEquipo={handleEquipoChange}
					onEliminar={eliminarFilaCombo}
				/>
			))}

			<div className="d-flex gap-2 justify-content-center mt-2 mb-3">
				<button
					className="btn btn-outline-secondary btn-sm"
					onClick={() => {
						setRows([]);
						setSelectedKeys(new Set());
						setFiltroEquipo("");
						setFiltroTipoMaterial("");
					}}
				>
					Limpiar
				</button>
				<button
					className="btn btn-primary btn-sm"
					onClick={() => generarTablaOC()}
					disabled={loading}
				>
					{loading ? "Cargando..." : "Mostrar materiales en cotización"}
				</button>
			</div>

			
				</>
			)}

			{rows.length > 0 && (
				<div className="row g-2 mb-2 align-items-end">
					<div className="col-auto">
						<label className="form-label mb-1 small">Filtrar por Equipo</label>
						<select
							className="form-select form-select-sm"
							value={filtroEquipo}
							onChange={(e) => {
								setFiltroEquipo(e.target.value);
								setSelectedKeys(new Set());
							}}
						>
							<option value="">— Todos los equipos —</option>
							{equiposSeleccionados.map(eq => (
								<option key={eq.id_equipo} value={eq.id_equipo}>
									{eq.ot} / {eq.label}
								</option>
							))}
						</select>
					</div>
					<div className="col-auto">
						<label className="form-label mb-1 small">Filtrar por Tipo Material</label>
						<select
							className="form-select form-select-sm"
							value={filtroTipoMaterial}
							onChange={(e) => {
								setFiltroTipoMaterial(e.target.value);
								setSelectedKeys(new Set());
							}}
						>
							<option value="">— Todos los tipos —</option>
							{conteosPorTipo.Acero > 0 && <option value="Acero">PMT / Acero ({conteosPorTipo.Acero})</option>}
							{conteosPorTipo.Componente > 0 && <option value="Componente">Componentes ({conteosPorTipo.Componente})</option>}
							{conteosPorTipo.Perno > 0 && <option value="Perno">Pernos ({conteosPorTipo.Perno})</option>}
							{conteosPorTipo.Electrico > 0 && <option value="Electrico">Eléctrico ({conteosPorTipo.Electrico})</option>}
						</select>
					</div>
					{(filtroEquipo || filtroTipoMaterial) && (
						<div className="col-auto">
							<button
								className="btn btn-outline-secondary btn-sm"
								onClick={() => {
									setFiltroEquipo("");
									setFiltroTipoMaterial("");
								}}
							>
								Limpiar filtros
							</button>
						</div>
					)}
					<div className="col-auto ms-auto">
						<small className="text-muted">
							{rowsFiltradas.length} de {rows.length} items
						</small>
					</div>
				</div>
			)}

			{tiposMezclados && (
				<div className="alert alert-warning py-2 mb-2">
					<small>
						<strong>⚠️ Tipos mezclados:</strong> Has seleccionado items de diferentes tipos 
						({tiposMezclados.join(", ")}). Debes generar OCs separadas por tipo.
					</small>
				</div>
			)}

			<TablaOrdenesCompra
				rows={rowsFiltradas}
				loading={loading}
				selectedKeys={selectedKeys}
				onSelectionChange={setSelectedKeys}
				onFieldChange={setRowField}
				totalSeleccion={totalSeleccion}
				mostrarColumnaKG={mostrarColumnaKG && filtroTipoMaterial !== "Componente" && filtroTipoMaterial !== "Perno" && filtroTipoMaterial !== "Electrico"}
			/>

			<div className="d-flex justify-content-end gap-4 mt-2">
				<div><b>Neto:</b> {netoSel.toLocaleString("es-CL")}</div>
				<div><b>IVA (19%):</b> {ivaSel.toLocaleString("es-CL")}</div>
				<div><b>Total:</b> {totalSel.toLocaleString("es-CL")}</div>
			</div>

			<div className="d-flex justify-content-center mt-3">
				<button
					className="btn btn-success"
					onClick={generarOC}
					disabled={selectedKeys.size === 0 || generatingOC || tiposMezclados}
				>
					{generatingOC ? "Generando Orden" : "Generar Orden de Compra"}
				</button>
			</div>
		</>
	);
};

export default OrdenesCompraMateriales;