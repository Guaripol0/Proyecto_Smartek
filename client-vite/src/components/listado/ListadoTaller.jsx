import React, { useEffect, useMemo, useState, useRef } from 'react';
import Sierra from "./listadotaller/sierra/Sierra";
import CNC from './listadotaller/cnc/CNC';
import Pmt_MH from './listadotaller/pmt-mh/Pmt_MH';
import '../../css/Tables.css';
import { useAuth } from '../../context/AuthContext';
import { upsertTrabajo, obtenerActivas } from '../../context/trabajoTallerApi';
import { api } from '../../context/api';

const ListadoTaller = ({ subSeccionTaller, estadoTallerPMT, setEstadoTallerPMT }) => {
  const { hasRole, loading, usuario: authUser } = useAuth();
  const esTaller = hasRole && hasRole('taller');
  const esSupervisor = hasRole && (hasRole('supervisor') || hasRole('admin'));

  const [pestanaActiva, setPestanaActiva] = useState('sierra1');
  const [asignLoaded, setAsignLoaded] = useState(!esTaller);
  const [operarioId, setOperarioId] = useState("");
  const [operarios, setOperarios] = useState([]);
  const [asignando, setAsignando] = useState(false);

  const lastSigRef = useRef("");

  const signTrabajos = (trabajos = []) => {
    return trabajos
      .map(t => {
        const head = `${t.trabajo.id_trabajo}|${t.trabajo.area}|${t.trabajo.estado}|${t.trabajo.updated_at}`;
        const items = (t.items || [])
          .map(i => `${i.ot_id}:${i.equipo_id}:${i.todos_conjuntos ? 1 : 0}:${i.conjunto ?? ''}:${i.estado}`)
          .join(',');
        return `${head}#${items}`;
      })
      .sort()
      .join(';');
  };

  const sierraState = estadoTallerPMT;

  // ------- helpers estado base -------
  const crearBase = () => ({
    combinaciones: [{ ot: null, equipo: null, conjuntos: null }],
    equiposPorOt: {},
    pmtData: [],
    trabajoDefinido: false,
    reverseCaracteristicas: false,
    campoOrdenSecundario: null,
    reverseSecundario: false,
    filtroConjunto: "",
    conjuntosDisponibles: []
  });

  const normalizeCombos = (combos = []) =>
    combos.slice().sort((a, b) => {
      const ao = a.ot?.value ?? 0, bo = b.ot?.value ?? 0;
      if (ao !== bo) return ao - bo;
      const ae = a.equipo?.value ?? 0, be = b.equipo?.value ?? 0;
      if (ae !== be) return ae - be;
      const ac = a.conjuntos?.value ?? '', bc = b.conjuntos?.value ?? '';
      return ac.localeCompare(bc);
    })

  const mapTrabajosToEstado = (trabajos) => {
    const base = { sierra1: crearBase(), sierra2: crearBase(), CNC: crearBase() };
    for (const pack of trabajos || []) {
      const area = pack.trabajo.area; // 'sierra1'|'sierra2'|'CNC'
      const destino = base[area];
      if (!destino) continue;

      const combos = pack.items.map(it => ({
        ot: { value: it.ot_id, label: `OT ${it.ot_id}` },
        equipo: { value: it.equipo_id, label: `Equipo ${it.equipo_id}` },
        conjuntos: it.todos_conjuntos ? null : { value: it.conjunto, label: it.conjunto }
      }));
      const ordenados = normalizeCombos(combos);

      if (ordenados.length) {
        destino.combinaciones = ordenados;
        destino.trabajoDefinido = true;
      }
    }
    return base;
  };

  useEffect(() => {
    let cancelado = false;
    const fetchOperarios = async () => {
      try {
        if (!esSupervisor) return;
        const { data } = await api.get('/usuarios/taller');
        if (!cancelado) setOperarios(data.usuarios || []);
      } catch (err) {
        console.error("Error al obtener operarios:", err);
      }
    };
    fetchOperarios();
    return () => { cancelado = true; };
  }, [esSupervisor]);

  const sameCombos = (a = [], b = []) => {
    const na = normalizeCombos(a), nb = normalizeCombos(b);
    if (na.length !== nb.length) return false;
    for (let i = 0; i < na.length; i++) {
      const x = na[i], y = nb[i];
      const cx = x.conjuntos?.value ?? null;
      const cy = y.conjuntos?.value ?? null;
      if (x.ot?.value !== y.ot?.value || x.equipo?.value !== y.equipo?.value || cx !== cy) return false;
    }
    return true;
  };

  useEffect(() => {
    if (loading || !esTaller) return;

    const userId = authUser?.sub || authUser?.id || authUser?.id_usuario;
    if (!userId) return;

    let stopped = false;

    const tick = async (first = false) => {
      try {
        const { data } = await obtenerActivas({ usuario: userId });

        const sig = signTrabajos(data.trabajos);
        if (sig === lastSigRef.current) {
          if (!stopped && !asignLoaded) setAsignLoaded(true);
          return;
        }
        lastSigRef.current = sig;

        const next = mapTrabajosToEstado(data.trabajos);
        setEstadoTallerPMT(prev => {
          let changed = false;
          const out = { ...prev };

          for (const key of Object.keys(next)) {
            const prevComb = prev[key]?.combinaciones ?? [];
            const nextComb = next[key]?.combinaciones ?? [];
            if (!sameCombos(prevComb, nextComb)) {
              out[key] = { ...prev[key], ...next[key] };
              changed = true;
            }
          }
          return changed ? out : prev; // ⬅ retorna prev si nada cambió
        });
      } finally {
        if (!stopped && !asignLoaded) setAsignLoaded(true);
      }
    };

    tick(true);
    const id = setInterval(() => tick(false), 5000);
    return () => { stopped = true; clearInterval(id); };
  }, [loading, esTaller, authUser, asignLoaded, setEstadoTallerPMT]);

  // ------- Supervisor/Admin: construir payload desde pestaña activa -------
  const combosActuales = useMemo(() => {
    const key = pestanaActiva === 'CNC' ? 'CNC' : pestanaActiva;
    return sierraState[key]?.combinaciones || [];
  }, [pestanaActiva, sierraState]);

  const combosToItems = (combinaciones) => {
    const byKey = new Map();
    for (const c of combinaciones) {
      const otId = c.ot?.value;
      const eqId = c.equipo?.value;
      if (!otId || !eqId) continue;
      const k = `${otId}:${eqId}`;
      const bucket = byKey.get(k) ?? { ot_id: otId, equipo_id: eqId, conjuntos: [], anyAll: false };
      if (!c.conjuntos) bucket.anyAll = true; else bucket.conjuntos.push(c.conjuntos.value);
      byKey.set(k, bucket);
    }
    const items = [];
    for (const b of byKey.values()) {
      if (b.anyAll) items.push({ ot_id: b.ot_id, equipo_id: b.equipo_id, todos_conjuntos: true });
      else items.push({ ot_id: b.ot_id, equipo_id: b.equipo_id, todos_conjuntos: false, conjuntos: [...new Set(b.conjuntos)] });
    }
    return items;
  };

  const puedeAsignar = esSupervisor && combosToItems(combosActuales).length > 0 && operarioId;

  const handleAsignar = async () => {
    try {
      setAsignando(true);
      const items = combosToItems(combosActuales);
      const area = pestanaActiva; // 'sierra1'|'sierra2'|'CNC'
      await upsertTrabajo({ usuario_taller_id: Number(operarioId), area, items, mode: "replace" });
      alert(`Trabajo asignado al operario ${operarioId}`);
    } catch {
      alert("No se pudo asignar el trabajo");
    } finally {
      setAsignando(false);
    }
  };

  const setEquiposPorOtCNC = (updater) => {
    setEstadoTallerPMT(prev => {
      const anterior = typeof updater === "function" ? updater(prev.CNC.equiposPorOt) : updater;
      return { ...prev, CNC: { ...prev.CNC, equiposPorOt: anterior } };
    });
  };

  const updateCampoCNC = (campo, valor) => {
    setEstadoTallerPMT(prev => ({ ...prev, CNC: { ...prev.CNC, [campo]: valor } }));
  };

  const updateCampoSierra = (key, campo, valor) => {
    setEstadoTallerPMT(prev => ({ ...prev, [key]: { ...prev[key], [campo]: valor } }));
  };

  const obtenerNombreLegible = (key) => `Sierra ${key.replace("sierra", "")}`;

  // ------- Skeleton inicial para taller (evita "pestañeo") -------
  if (esTaller && !asignLoaded) {
    return (
      <div className="container">
        <div className="p-3">
          <div className="placeholder-glow">
            <span className="placeholder col-6"></span>
            <span className="placeholder col-4"></span>
            <span className="placeholder col-8"></span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header d-flex align-items-center justify-content-between">
          <h5
            className={`card-title mb-1 mt-1 ${subSeccionTaller === 'pmt-mh' ? 'mx-auto' : ''
              }`}
          >
            Listado de Taller
          </h5>
          {subSeccionTaller === 'pmt' && pestanaActiva !== 'CNC' && esSupervisor && (
            <div className="d-flex align-items-center gap-2">
              <label htmlFor="operarioId" className="me-1 mb-0">Asignar a:</label>
              <select
                id="operarioId"
                name="operarioId"
                className="form-select form-select-sm"
                style={{ width: 260 }}
                value={operarioId}
                onChange={(e) => setOperarioId(e.target.value)}
              >
                <option value="">Selecciona operario…</option>
                {operarios.map(u => (
                  <option key={u.id_usuario} value={u.id_usuario}>
                    {u.nombre_usuario}
                  </option>
                ))}
              </select>
              <button
                className="btn btn-sm btn-primary"
                disabled={!puedeAsignar || asignando}
                onClick={handleAsignar}
              >
                {asignando ? "Asignando..." : "Asignar"}
              </button>
            </div>
          )}
        </div>

        <div className="card-body">
          {subSeccionTaller === 'pmt' && (
            <>
              <ul className="nav nav-tabs">
                {Object.keys(sierraState).filter(k => k.startsWith('sierra')).map(key => (
                  <li className="nav-item" key={key}>
                    <button
                      className={`nav-link ${pestanaActiva === key ? 'active' : ""}`}
                      onClick={() => setPestanaActiva(key)}
                    >
                      {obtenerNombreLegible(key)}
                    </button>
                  </li>
                ))}
                {!esTaller && (
                  <li className="nav-item">
                    <button
                      className={`nav-link ${pestanaActiva === 'CNC' ? 'active' : ""}`}
                      onClick={() => setPestanaActiva('CNC')}
                    >
                      CNC
                    </button>
                  </li>)}
              </ul>

              {pestanaActiva !== "CNC" && (
                <Sierra
                  areaKey={pestanaActiva}
                  combinaciones={sierraState[pestanaActiva].combinaciones}
                  setCombinaciones={val => updateCampoSierra(pestanaActiva, "combinaciones", val)}
                  equiposPorOt={sierraState[pestanaActiva].equiposPorOt}
                  setEquiposPorOt={(updater) =>
                    setEstadoTallerPMT(prev => {
                      const anterior = typeof updater === "function"
                        ? updater(prev[pestanaActiva].equiposPorOt)
                        : updater;
                      return { ...prev, [pestanaActiva]: { ...prev[pestanaActiva], equiposPorOt: anterior } };
                    })
                  }
                  titulo={obtenerNombreLegible(pestanaActiva)}
                  trabajoDefinido={sierraState[pestanaActiva].trabajoDefinido}
                  setTrabajoDefinido={val => updateCampoSierra(pestanaActiva, "trabajoDefinido", val)}
                  pmtData={sierraState[pestanaActiva].pmtData}
                  setPmtData={(val) =>
                    setEstadoTallerPMT(prev => ({
                      ...prev,
                      [pestanaActiva]: { ...prev[pestanaActiva], pmtData: val }
                    }))
                  }
                  reverseCaracteristicas={sierraState[pestanaActiva].reverseCaracteristicas}
                  setReverseCaracteristicas={val => updateCampoSierra(pestanaActiva, "reverseCaracteristicas", val)}
                  campoOrdenSecundario={sierraState[pestanaActiva].campoOrdenSecundario}
                  setCampoOrdenSecundario={val => updateCampoSierra(pestanaActiva, "campoOrdenSecundario", val)}
                  reverseSecundario={sierraState[pestanaActiva].reverseSecundario}
                  setReverseSecundario={val => updateCampoSierra(pestanaActiva, "reverseSecundario", val)}
                  filtroConjunto={sierraState[pestanaActiva].filtroConjunto}
                  setFiltroConjunto={(val) => updateCampoSierra(pestanaActiva, "filtroConjunto", val)}
                  conjuntosDisponibles={sierraState[pestanaActiva].conjuntosDisponibles}
                  setConjuntosDisponibles={(val) => updateCampoSierra(pestanaActiva, "conjuntosDisponibles", val)}
                />
              )}

              {!esTaller && pestanaActiva === 'CNC' && (
                <CNC
                  combinaciones={sierraState.CNC.combinaciones}
                  setCombinaciones={val => updateCampoCNC("combinaciones", val)}
                  equiposPorOt={sierraState.CNC.equiposPorOt}
                  setEquiposPorOt={setEquiposPorOtCNC}
                  titulo="CNC"
                  trabajoDefinido={sierraState.CNC.trabajoDefinido}
                  setTrabajoDefinido={val => updateCampoCNC("trabajoDefinido", val)}
                  pmtData={sierraState.CNC.pmtData}
                  setPmtData={val => updateCampoCNC("pmtData", val)}
                  reverseCaracteristicas={sierraState.CNC.reverseCaracteristicas}
                  setReverseCaracteristicas={val => updateCampoCNC("reverseCaracteristicas", val)}
                  campoOrdenSecundario={sierraState.CNC.campoOrdenSecundario}
                  setCampoOrdenSecundario={val => updateCampoCNC("campoOrdenSecundario", val)}
                  reverseSecundario={sierraState.CNC.reverseSecundario}
                  setReverseSecundario={val => updateCampoCNC("reverseSecundario", val)}
                  filtroConjunto={sierraState.CNC.filtroConjunto}
                  setFiltroConjunto={(val) => updateCampoCNC("filtroConjunto", val)}
                  conjuntosDisponibles={sierraState.CNC.conjuntosDisponibles}
                  setConjuntosDisponibles={(val) => updateCampoCNC("conjuntosDisponibles", val)}
                />
              )}
            </>
          )}

          {subSeccionTaller === 'mh' && esSupervisor && (
            <Pmt_MH />
          )}
        </div>
      </div>
    </div>
  );
};

export default ListadoTaller;
