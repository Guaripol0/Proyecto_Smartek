import pool from "../db.js";

export const getAvanceEquipos = async (req, res) => {
	const { equipos } = req.query;
	
	if (!equipos){
		return res.status(400).json({ error: 'Debe seleccionar al menos un equipo'});
	}

	const equipoIds = equipos.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));

	if (equipoIds.length === 0){
		return res.status(400).json({error: 'IDs de equipos inválidos'});
	}

	try {
		const resultado = [];
		const otsTotales = {}; // Para almacenar totales por OT

		for (const idEquipo of equipoIds) {
			const equipoInfo = await pool.query(
				`SELECT e.id_equipo, e.nro_equipo, e.nombre_equipo, e.id_ot, o.ot, o.nombre as nombre_ot
				FROM equipo e
				JOIN ot o ON o.id_ot = e.id_ot
				WHERE e.id_equipo = $1`,
				[idEquipo]
			);

			if (equipoInfo.rows.length === 0) continue;

			const equipo = equipoInfo.rows[0];

			// Si aún no hemos calculado los totales de esta OT, hacerlo ahora
			if (!otsTotales[equipo.id_ot]) {
				otsTotales[equipo.id_ot] = await calcularTotalesOT(equipo.id_ot);
			}

			const pmtCortes = await pool.query(
				`SELECT
					COALESCE(SUM(p.requerido), 0) as total_requerido,
					COALESCE(SUM(p.cortado), 0) as total_cortado
				FROM pmt p
				JOIN listado l ON l.id_listado = p.id_listado
				WHERE l.id_equipo = $1
					AND p.material IN ('F', 'M', 'L')`,
				[idEquipo]
			);

			const totalRequerido = parseFloat(pmtCortes.rows[0]?.total_requerido || 0);
			const totalCortado = parseFloat(pmtCortes.rows[0]?.total_cortado || 0);
			const pctCortes = totalRequerido > 0 ? (totalCortado / totalRequerido) * 100 : 0;

			const planosPmt = await pool.query(
				`SELECT
					COUNT(*) as total_planos,
					COUNT(*) FILTER(WHERE pl.estado = true) as planos_completados
				FROM planos pl
				JOIN listado l ON l.id_listado = pl.id_listado
				WHERE l.id_equipo = $1
					AND pl.area = 'PMT'`,
				[idEquipo]
			);

			const totalPlanosPmt = parseInt(planosPmt.rows[0]?.total_planos || 0);
			const planosCompletadosPmt = parseInt(planosPmt.rows[0]?.planos_completados || 0);
			const pctPlanosPmt = totalPlanosPmt > 0 ? (planosCompletadosPmt / totalPlanosPmt) * 100 : 0;
			
			const pctPmt = (pctCortes + pctPlanosPmt) / 2;

			const planosMh = await pool.query(
				`SELECT
					COUNT(*) as total_planos,
					COUNT(*) FILTER(WHERE pl.estado = true) as planos_completados
				FROM planos pl
				JOIN listado l ON l.id_listado = pl.id_listado
				WHERE l.id_equipo = $1
					AND pl.area = 'M&H'`,
				[idEquipo]
			);

			const totalPlanosMh = parseInt(planosMh.rows[0]?.total_planos || 0);
			const planosCompletadosMh = parseInt(planosMh.rows[0]?.planos_completados || 0);
			const pctMh = totalPlanosMh > 0 ? (planosCompletadosMh / totalPlanosMh) * 100 : 0;

			const compraStats = await pool.query(
				`WITH items_base AS (
					SELECT 'pmt' as tipo, p.id_pmt as id_item, COALESCE(p.requerido, 1) as cantidad_requerida, p.estado_compra
					FROM pmt p
					JOIN listado l ON l.id_listado = p.id_listado
					WHERE l.id_equipo = $1

					UNION ALL

					SELECT 'componente' as tipo, c.id_componente as id_item, COALESCE(c.cantidad, 1) as cantidad_requerida, c.estado_compra
					FROM componente c
					JOIN listado l ON l.id_listado = c.id_listado
					WHERE l.id_equipo = $1

					UNION ALL

					SELECT 'perno' as tipo, pr.id_pernos as id_item, COALESCE(pr.cantidad, 1) as cantidad_requerida, pr.estado_compra
					FROM pernos pr
					JOIN listado l ON l.id_listado = pr.id_listado
					WHERE l.id_equipo = $1
				)
				SELECT 
					SUM(cantidad_requerida) as total_unidades,

					SUM(cantidad_requerida) FILTER( 
						WHERE estado_compra IN ('En cotización', 'Compra Incompleta', 'Comprado', 'Recibido Parcial', 'Recibido Completo')
					) as unidades_cotizadas,

					SUM(cantidad_requerida) FILTER (
						WHERE estado_compra IN ('Compra Incompleta', 'Comprado', 'Recibido Parcial', 'Recibido Completo')
					) as unidades_compradas,

					SUM(cantidad_requerida) FILTER (
						WHERE estado_compra IN ('Recibido Parcial', 'Recibido Completo')
					) as unidades_recepcionadas, 

					COUNT(*) as total_items,
					COUNT(*) FILTER(
						WHERE estado_compra IN ('En cotización', 'Compra Incompleta', 'Comprado', 'Recibido Parcial', 'Recibido Completo')
					) as items_cotizados,
					COUNT(*) FILTER (
						WHERE estado_compra IN ('Compra Incompleta', 'Comprado', 'Recibido Parcial', 'Recibido Completo')
					) as items_comprados,
					COUNT(*) FILTER (
						WHERE estado_compra IN ('Recibido Parcial', 'Recibido Completo')
					) as items_recepcionados
				FROM items_base`,
				[idEquipo]
			);

			const stats = compraStats.rows[0] || {};

			const totalUnidades = parseFloat(stats.total_unidades || 0);
			const unidadesCotizadas = parseFloat(stats.unidades_cotizadas || 0);
			const unidadesCompradas = parseFloat(stats.unidades_compradas || 0);
			const unidadesRecepcionadas = parseFloat(stats.unidades_recepcionadas || 0);

			const totalItems = parseInt(stats.total_items || 0);
			const itemsCotizados = parseInt(stats.items_cotizados || 0);
			const itemsComprados = parseInt(stats.items_comprados || 0);
			const itemsRecepcionados = parseInt(stats.items_recepcionados || 0);

			const pctCotizados = totalUnidades > 0 ? (unidadesCotizadas / totalUnidades) * 100 : 0;
			const pctComprados = totalUnidades > 0 ? (unidadesCompradas / totalUnidades) * 100 : 0;
			const pctRecepcionados = totalUnidades > 0 ? (unidadesRecepcionadas / totalUnidades) * 100 : 0;

			const pctCompras = (pctCotizados + pctComprados + pctRecepcionados) / 3;

			const pctConversionCotizCompra = unidadesCotizadas > 0 ? (unidadesCompradas / unidadesCotizadas) * 100 : 0;
			const pctConversionCompraRecep = unidadesCompradas > 0 ? (unidadesRecepcionadas / unidadesCompradas) * 100 : 0;

			resultado.push({
				id_equipo: equipo.id_equipo,
				nro_equipo: equipo.nro_equipo,
				nombre_equipo: equipo.nombre_equipo,
				id_ot: equipo.id_ot,
				ot: equipo.ot,
				nombre_ot: equipo.nombre_ot,

				totales: {
					items: totalItems,
					unidades: totalUnidades,
					cortesMaterial: totalRequerido,
					planosPmt: totalPlanosPmt,
					planosMh: totalPlanosMh,
				},

				fabricacion: {
					pmt: {
						cortes: parseFloat(pctCortes.toFixed(1)),
						planos: parseFloat(pctPlanosPmt.toFixed(1)),
						total: parseFloat(pctPmt.toFixed(1)),
					},
					estructura: 0,
					mh: parseFloat(pctMh.toFixed(1)),
					integracion: 0,
					electrico: 0,
				},

				compras: {
					cotizados: parseFloat(pctCotizados.toFixed(1)),
					comprados: parseFloat(pctComprados.toFixed(1)),
					recepcionados: parseFloat(pctRecepcionados.toFixed(1)),
					total: parseFloat(pctCompras.toFixed(1)),
				},

				eficienciaAdquisiciones: {
					cotizacionACompra: parseFloat(pctConversionCotizCompra.toFixed(1)),
					compraARecepcion: parseFloat(pctConversionCompraRecep.toFixed(1)),
				},

				conteos: {
					itemsCotizados,
					itemsComprados,
					itemsRecepcionados,
					unidadesCotizadas: Math.round(unidadesCotizadas),
					unidadesCompradas: Math.round(unidadesCompradas),
					unidadesRecepcionadas: Math.round(unidadesRecepcionadas),
					totalUnidades: Math.round(totalUnidades),
					cortado: Math.round(totalCortado),
					requerido: Math.round(totalRequerido),
					planosCompletadosPmt,
					planosCompletadosMh,
				}
			});
		}

		res.json({
			equipos: resultado,
			totalesOT: otsTotales
		});
	} catch (err) {
		console.error('Error en getAvanceEquipos:', err);
		res.status(500).json({ error: 'Error al obtener avance de equipos'});
	}
};

// Función auxiliar para calcular totales de toda la OT
async function calcularTotalesOT(idOt) {
	// Obtener todos los equipos de la OT
	const equiposOT = await pool.query(
		`SELECT id_equipo FROM equipo WHERE id_ot = $1`,
		[idOt]
	);

	const totalEquiposOT = equiposOT.rows.length;

	if (totalEquiposOT === 0) {
		return {
			totalEquipos: 0,
			avanceGeneral: 0,
			fabricacion: 0,
			compras: 0
		};
	}

	let sumaFabricacion = 0;
	let sumaCompras = 0;

	for (const eq of equiposOT.rows) {
		const idEquipo = eq.id_equipo;

		// Calcular PMT (cortes + planos)
		const pmtCortes = await pool.query(
			`SELECT
				COALESCE(SUM(p.requerido), 0) as total_requerido,
				COALESCE(SUM(p.cortado), 0) as total_cortado
			FROM pmt p
			JOIN listado l ON l.id_listado = p.id_listado
			WHERE l.id_equipo = $1
				AND p.material IN ('F', 'M', 'L')`,
			[idEquipo]
		);

		const totalRequerido = parseFloat(pmtCortes.rows[0]?.total_requerido || 0);
		const totalCortado = parseFloat(pmtCortes.rows[0]?.total_cortado || 0);
		const pctCortes = totalRequerido > 0 ? (totalCortado / totalRequerido) * 100 : 0;

		const planosPmt = await pool.query(
			`SELECT
				COUNT(*) as total_planos,
				COUNT(*) FILTER(WHERE pl.estado = true) as planos_completados
			FROM planos pl
			JOIN listado l ON l.id_listado = pl.id_listado
			WHERE l.id_equipo = $1
				AND pl.area = 'PMT'`,
			[idEquipo]
		);

		const totalPlanosPmt = parseInt(planosPmt.rows[0]?.total_planos || 0);
		const planosCompletadosPmt = parseInt(planosPmt.rows[0]?.planos_completados || 0);
		const pctPlanosPmt = totalPlanosPmt > 0 ? (planosCompletadosPmt / totalPlanosPmt) * 100 : 0;

		const pctPmt = (pctCortes + pctPlanosPmt) / 2;

		// M&H
		const planosMh = await pool.query(
			`SELECT
				COUNT(*) as total_planos,
				COUNT(*) FILTER(WHERE pl.estado = true) as planos_completados
			FROM planos pl
			JOIN listado l ON l.id_listado = pl.id_listado
			WHERE l.id_equipo = $1
				AND pl.area = 'M&H'`,
			[idEquipo]
		);

		const totalPlanosMh = parseInt(planosMh.rows[0]?.total_planos || 0);
		const planosCompletadosMh = parseInt(planosMh.rows[0]?.planos_completados || 0);
		const pctMh = totalPlanosMh > 0 ? (planosCompletadosMh / totalPlanosMh) * 100 : 0;

		// Fabricación total (PMT + Estructura(0) + M&H + Integración(0) + Eléctrico(0)) / 5
		const fabricacionEquipo = (pctPmt + 0 + pctMh + 0 + 0) / 5;
		sumaFabricacion += fabricacionEquipo;

		// Compras
		const compraStats = await pool.query(
			`WITH items_base AS (
				SELECT COALESCE(p.requerido, 1) as cantidad_requerida, p.estado_compra
				FROM pmt p
				JOIN listado l ON l.id_listado = p.id_listado
				WHERE l.id_equipo = $1

				UNION ALL

				SELECT COALESCE(c.cantidad, 1) as cantidad_requerida, c.estado_compra
				FROM componente c
				JOIN listado l ON l.id_listado = c.id_listado
				WHERE l.id_equipo = $1

				UNION ALL

				SELECT COALESCE(pr.cantidad, 1) as cantidad_requerida, pr.estado_compra
				FROM pernos pr
				JOIN listado l ON l.id_listado = pr.id_listado
				WHERE l.id_equipo = $1
			)
			SELECT 
				SUM(cantidad_requerida) as total_unidades,
				SUM(cantidad_requerida) FILTER(WHERE estado_compra IN ('En cotización', 'Compra Incompleta', 'Comprado', 'Recibido Parcial', 'Recibido Completo')) as unidades_cotizadas,
				SUM(cantidad_requerida) FILTER(WHERE estado_compra IN ('Compra Incompleta', 'Comprado', 'Recibido Parcial', 'Recibido Completo')) as unidades_compradas,
				SUM(cantidad_requerida) FILTER(WHERE estado_compra IN ('Recibido Parcial', 'Recibido Completo')) as unidades_recepcionadas
			FROM items_base`,
			[idEquipo]
		);

		const stats = compraStats.rows[0] || {};
		const totalUnidades = parseFloat(stats.total_unidades || 0);
		const unidadesCotizadas = parseFloat(stats.unidades_cotizadas || 0);
		const unidadesCompradas = parseFloat(stats.unidades_compradas || 0);
		const unidadesRecepcionadas = parseFloat(stats.unidades_recepcionadas || 0);

		const pctCotizados = totalUnidades > 0 ? (unidadesCotizadas / totalUnidades) * 100 : 0;
		const pctComprados = totalUnidades > 0 ? (unidadesCompradas / totalUnidades) * 100 : 0;
		const pctRecepcionados = totalUnidades > 0 ? (unidadesRecepcionadas / totalUnidades) * 100 : 0;

		const comprasEquipo = (pctCotizados + pctComprados + pctRecepcionados) / 3;
		sumaCompras += comprasEquipo;
	}

	const fabricacionPromedio = sumaFabricacion / totalEquiposOT;
	const comprasPromedio = sumaCompras / totalEquiposOT;
	const avanceGeneral = (fabricacionPromedio + comprasPromedio) / 2;

	return {
		totalEquipos: totalEquiposOT,
		avanceGeneral: parseFloat(avanceGeneral.toFixed(1)),
		fabricacion: parseFloat(fabricacionPromedio.toFixed(1)),
		compras: parseFloat(comprasPromedio.toFixed(1))
	};
}