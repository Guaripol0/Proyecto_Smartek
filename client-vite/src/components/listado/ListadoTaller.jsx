import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import Sierra from "./listadotaller/sierra/Sierra";
import CNC from './listadotaller/cnc/CNC';
import Pmt_MH from './listadotaller/pmt-mh/Pmt_MH';
import TrabajosCompletados from './TrabajosCompletados';
import '../../css/Tables.css';
import { useAuth } from '../../context/AuthContext';
import { upsertTrabajo, obtenerActivas } from '../../context/trabajoTallerApi';
import { api } from '../../context/api';
import { io } from 'socket.io-client';
import Swal from 'sweetalert2';

const ListadoTaller = ({ subSeccionTaller, estadoTallerPMT, setEstadoTallerPMT }) => {
  const { hasRole, loading, usuario: authUser } = useAuth();
  const esTaller = hasRole && hasRole('taller');
  const esSupervisor = hasRole && (hasRole('supervisor') || hasRole('admin'));

  const [pestanaActiva, setPestanaActiva] = useState('sierra1');
  const [asignLoaded, setAsignLoaded] = useState(!esTaller);
  const [operarioId, setOperarioId] = useState("");
  const [operarios, setOperarios] = useState([]);
  const [asignando, setAsignando] = useState(false);
  const puedeVerSupervisor = esSupervisor && !!operarioId;

  const lastSigRef = useRef("");
  const estadoRef = useRef(estadoTallerPMT);
  const [reloadPMT, setReloadPMT] = useState({ sierra1: 0, sierra2: 0 });
  const [pollInterval, setPollInterval] = useState(6000);
  const consecutiveNoChangesRef = useRef(0);

  const SOCKET_URL = (import.meta.env.VITE_API_BASE
    ?? api?.defaults?.baseURL
    ?? '/api'
  ).replace(/\/+$/, '');

  useEffect(()=>{
    estadoRef.current = estadoTallerPMT;
  }, [estadoTallerPMT]);

  const signTrabajos = useCallback((trabajos = []) => {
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
  },[]);

  const sierraState = estadoTallerPMT;

  const crearBase = useCallback(() => ({
    trabajoId: null,
    estadoTrabajo: 'pendiente',
    combinaciones: [{ ot: null, equipo: null, conjuntos: null }],
    equiposPorOt: {},
    pmtData: [],
    trabajoDefinido: false,
    reverseCaracteristicas: false,
    campoOrdenSecundario: null,
    reverseSecundario: false,
    filtroConjunto: "",
    conjuntosDisponibles: []
  }), []);

  const normalizeCombos = useCallback((combos = []) => {
    return combos.slice().sort((a, b) => {
      const ao = a.ot?.value ?? 0, bo = b.ot?.value ?? 0;
      if (ao !== bo) return ao - bo;
      const ae = a.equipo?.value ?? 0, be = b.equipo?.value ?? 0;
      if (ae !== be) return ae - be;
      const ac = a.conjuntos?.value ?? '', bc = b.conjuntos?.value ?? '';
      return ac.localeCompare(bc);
    });
  }, []);

  const sameCombos = useCallback((a = [], b = []) => {
    const na = normalizeCombos(a), nb = normalizeCombos(b);
    if (na.length !== nb.length) return false;
    for (let i = 0; i < na.length; i++) {
      const x = na[i], y = nb[i];
      const cx = x.conjuntos?.value ?? null;
      const cy = y.conjuntos?.value ?? null;
      if (x.ot?.value !== y.ot?.value || x.equipo?.value !== y.equipo?.value || cx !== cy) return false;
    }
    return true;
  }, [normalizeCombos]);

  const mapTrabajosToEstado = useCallback((trabajos) => {
    const base = { sierra1: crearBase(), sierra2: crearBase(), CNC: crearBase() };
    for (const pack of trabajos || []) {
      const area = pack.trabajo.area;
      const destino = base[area];
      if (!destino) continue;

      const combos = pack.items.map(it => ({
        ot: { value: it.ot_id, label: `OT ${it.ot ?? it.ot_id}` },
        equipo: { value: it.equipo_id, label: `Equipo ${it.equipo_id}` },
        conjuntos: it.todos_conjuntos ? null : { value: it.conjunto, label: it.conjunto }
      }));
      const ordenados = normalizeCombos(combos);

      if (ordenados.length) {
        destino.combinaciones = ordenados;
        destino.trabajoDefinido = true;
        destino.trabajoId = pack.trabajo.id_trabajo;
        destino.estadoTrabajo = pack.trabajo.estado;
      }
    }
    return base;
  }, [crearBase, normalizeCombos]);

  useEffect(() => {
    if (!esSupervisor) return;
    setEstadoTallerPMT(prev => ({
      ...prev,
      sierra1: {
        ...prev.sierra1,
        trabajoId: null,
        estadoTrabajo: 'pendiente',
        combinaciones: [{ ot: null, equipo: null, conjuntos: null }],
        pmtData: [],
        trabajoDefinido: false
      },
      sierra2: {
        ...prev.sierra2,
        trabajoId: null,
        estadoTrabajo: 'pendiente',
        combinaciones: [{ ot: null, equipo: null, conjuntos: null }],
        pmtData: [],
        trabajoDefinido: false
      },
    }));
    lastSigRef.current = "";
  }, [esSupervisor, operarioId, setEstadoTallerPMT]);

  useEffect(() => {
    if (!esSupervisor) return;
    let cancelado = false;

    const fetchOperarios = async () => {
      try {
        const { data } = await api.get('/usuarios/taller');
        if (!cancelado) setOperarios(data.usuarios || []);
      } catch (err) {
        console.error("Error al obtener operarios:", err);
      }
    };
    fetchOperarios();
    return () => { cancelado = true; };
  }, [esSupervisor]);

  useEffect(() => {
    if (!esSupervisor || !operarioId) return;
    let stopped = false;

    const cargar = async () => {
      try {
        const { data } = await obtenerActivas({
          usuario: Number(operarioId),
          incluirCompletados: false 
        });

        const sig = signTrabajos(data.trabajos);
        if (sig === lastSigRef.current) return;
        lastSigRef.current = sig;

        const next = mapTrabajosToEstado(data.trabajos);
        setEstadoTallerPMT(prev => {
          let changed = false;
          const out = { ...prev };
          for (const k of ['sierra1', 'sierra2']) {
            const prevComb = prev[k]?.combinaciones || [];
            const nextComb = next[k]?.combinaciones || [];
            const prevEstado = prev[k]?.estadoTrabajo;
            const nextEstado = next[k]?.estadoTrabajo;

            if (!sameCombos(prevComb, nextComb) || prevEstado !== nextEstado) {
              out[k] = { ...prev[k], ...next[k], trabajoDefinido: nextComb.length > 0 };
              changed = true;
            }
          }
          return changed ? out : prev;
        });
      } catch (err) {
        console.error("Error al cargar estado de operario:", err);
      }
    };

    cargar();
    const id = setInterval(() => !stopped && cargar(), 6000);
    return () => { stopped = true; clearInterval(id); };
  }, [esSupervisor, operarioId, setEstadoTallerPMT, signTrabajos, mapTrabajosToEstado, sameCombos]);

  useEffect(() => {
    if (loading || !esTaller) return;

    const userId = authUser?.sub || authUser?.id || authUser?.id_usuario;
    if (!userId) return;

    let stopped = false;

    const tick = async (isInitial = false) => {
      try {
        const { data } = await obtenerActivas({ 
          usuario: userId, 
          incluirCompletados: false 
        });

        const sig = signTrabajos(data.trabajos);

        if (sig === lastSigRef.current) {
          consecutiveNoChangesRef.current++;

          if (consecutiveNoChangesRef.current > 5){
            setPollInterval(10000);
          }

          if (!stopped && !asignLoaded) setAsignLoaded(true);
          return;
        }

        consecutiveNoChangesRef.current = 0;
        setPollInterval(3000);

        lastSigRef.current = sig;
        const next = mapTrabajosToEstado(data.trabajos);

        setEstadoTallerPMT(prev => {
          let changed = false;
          const out = { ...prev };
          for (const key of Object.keys(next)) {
            const prevComb = prev[key]?.combinaciones ?? [];
            const nextComb = next[key]?.combinaciones ?? [];
            const prevEstado = prev[key]?.estadoTrabajo;
            const nextEstado = next[key]?.estadoTrabajo;
            
            if (!sameCombos(prevComb, nextComb) || prevEstado !== nextEstado) {
              out[key] = { ...prev[key], ...next[key] };
              changed = true;
            }
          }
          return changed ? out : prev;
        });
      } catch (err){
        console.error("Error enpolling:", err);
      } finally {
        if (!stopped && !asignLoaded && isInitial) setAsignLoaded(true);
      }
    };

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      withCredentials: true,
      path: "/socket.io",
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });

    socket.emit('join', { userId, areas: ['sierra1', 'sierra2'] });

    socket.on('trabajo.update', ({ area }) => {
      console.log('[Socket] trabajo.update:', area);
      setReloadPMT(prev => ({ ...prev, [area]: (prev[area] || 0) + 1 }));
      tick();
      consecutiveNoChangesRef.current = 0;
      setPollInterval(3000);
    });

    socket.on('pmt.update', ({ area }) => {
      console.log('[Socket] pmt.update:', area);
      setReloadPMT(prev => ({ ...prev, [area]: (prev[area] || 0) + 1 }));
    });

    socket.on('connect', ()=> {
      console.log('[Socket] Conectado');
      tick();
    });

    socket.on('disconnect', () => {
      console.log('[Socket] Desconectado');
    });

    socket.on('error', (error) => {
      console.error('[Socket] Error:', error);
    });

    tick(true);
    const intervalId = setInterval(() => !stopped && tick(), pollInterval);

    return () => { 
      stopped = true; 
      clearInterval(intervalId); 
      socket.disconnect(); 
    };
  }, [
    loading, 
    esTaller, 
    authUser, 
    asignLoaded, 
    setEstadoTallerPMT,
    pollInterval,
    signTrabajos,
    mapTrabajosToEstado,
    sameCombos
  ]);

  useEffect(() => {
    if (!esSupervisor) return;

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      withCredentials: true,
      path: "/socket.io"
    });

    const handlePmtUpdate = ({ area, ot_id, equipo_id, conjunto }) => {
      const combos = estadoRef.current?.[area]?.combinaciones || [];
      const match = combos.some(c => {
        const sameOT = c.ot?.value === Number(ot_id);
        const sameEQ = c.equipo?.value === Number(equipo_id);
        const sameCJ = !c.conjuntos || c.conjuntos.value === conjunto || conjunto == null;
        return sameOT && sameEQ && sameCJ;
      });

      if (!match) return;
      setReloadPMT(prev => ({ ...prev, [area]: (prev[area] || 0) + 1 }));
    };

    socket.on("pmt.update", handlePmtUpdate);
    socket.on('connect', () => console.log('[Socket Supervisor] Conectado'));
    socket.on('disconnect', () => console.log('[Socket Supervisor] Desconectado'));

    return () => { 
      socket.off("pmt.update", handlePmtUpdate); 
      socket.disconnect(); 
    };
  }, [esSupervisor, SOCKET_URL]);

  const combosActuales = useMemo(() => {
    const key = pestanaActiva === 'CNC' ? 'CNC' : pestanaActiva;
    return estadoTallerPMT[key]?.combinaciones || [];
  }, [pestanaActiva, estadoTallerPMT]);

  const combosToItems = useCallback((combinaciones) => {
    const byKey = new Map();
    for (const c of combinaciones) {
      const otId = c.ot?.value;
      const eqId = c.equipo?.value;
      if (!otId || !eqId) continue;
      const k = `${otId}:${eqId}`;
      const bucket = byKey.get(k) ?? { ot_id: otId, equipo_id: eqId, conjuntos: [], anyAll: false };
      if (!c.conjuntos) bucket.anyAll = true; 
      else bucket.conjuntos.push(c.conjuntos.value);
      byKey.set(k, bucket);
    }
    const items = [];
    for (const b of byKey.values()) {
      if (b.anyAll) {
        items.push({ ot_id: b.ot_id, equipo_id: b.equipo_id, todos_conjuntos: true });
      } else { 
        items.push({ 
          ot_id: b.ot_id, 
          equipo_id: b.equipo_id, 
          todos_conjuntos: false, 
          conjuntos: [...new Set(b.conjuntos)] 
        });
      }
    }
    return items;
  },[]);

  const puedeAsignar = esSupervisor && combosToItems(combosActuales).length > 0 && operarioId;

  const handleAsignar = async () => {
    try {
      setAsignando(true);
      const items = combosToItems(combosActuales);
      const area = pestanaActiva;

      const response = await upsertTrabajo({
        usuario_taller_id: Number(operarioId),
        area,
        items,
        mode: "replace"
      });

      lastSigRef.current = "";

      const { data } = await obtenerActivas({
        usuario: Number(operarioId),
        incluirCompletados: false
      })

      const next = mapTrabajosToEstado(data.trabajos);
      setEstadoTallerPMT(prev => {
        const out = { ...prev };
        for (const k of ['sierra1', 'sierra2']) {
          out[k] = { 
            ...prev[k], 
            ...next[k], 
            trabajoDefinido: next[k].combinaciones.length > 0 };
        }
        return out;
      });

      if (response.data.itemsCompletados && response.data.itemsCompletados.length > 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Trabajo Asignado con Advertencias',
          html: `
            <p>${response.data.mensaje}</p>
            <hr>
            <p><strong>Items omitidos:</strong></p>
            <ul style="text-align: left;">
              ${response.data.itemsCompletados.map(item => `<li>${item}</li>`).join('')}
            </ul>  
          `,
          confirmButtonText: 'Entendido'
        });
      } else {
        Swal.fire({
          icon: 'success',
          title: '¡Trabajo Asignado!',
          text: `Trabajo asignado existosamente`,
          timer: 2000,
          showConfirmButton: false
        });
      }
    } catch (error) {
      if (error.response?.data?.error === 'TODOS_ITEMS_COMPLETADOS'){
        Swal.fire({
          icon: 'error',
          title: 'No se puede asignar',
          html: `
            <p>${error.response.data.message}</p>
            <hr>
            <p><strong>Items Completados:</strong></p>
            <ul style="text-align: left;">
              ${error.response.data.itemsCompletados.map(item => `<li>${item}</li>`).join('')}
            </ul>
          `,
          confirmButtonText: 'Entendido'
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'No se pudo asignar el trabajo',
          confirmButtonText: 'Entendido'
        });
      }
    } finally {
      setAsignando(false);
    }
  };

  const setEquiposPorOtCNC = useCallback((updater) => {
    setEstadoTallerPMT(prev => {
      const anterior = typeof updater === "function" ? updater(prev.CNC.equiposPorOt) : updater;
      return { ...prev, CNC: { ...prev.CNC, equiposPorOt: anterior } };
    });
  }, [setEstadoTallerPMT]);

  const updateCampoCNC = useCallback((campo, valor) => {
    setEstadoTallerPMT(prev => ({ ...prev, CNC: { ...prev.CNC, [campo]: valor } }));
  }, [setEstadoTallerPMT]);

  const updateCampoSierra = useCallback((key, campo, valor) => {
    setEstadoTallerPMT(prev => ({ ...prev, [key]: { ...prev[key], [campo]: valor } }));
  }, [setEstadoTallerPMT]);

  const obtenerNombreLegible = useCallback((key) => `Sierra ${key.replace("sierra", "")}`, []);

  const setPmtDataMap = useMemo(() => ({
    sierra1: (updater) => setEstadoTallerPMT(prev => {
      const prevVal = prev.sierra1.pmtData;
      const nextVal = typeof updater === 'function' ? updater(prevVal) : updater;
      if (nextVal === prevVal) return prev;
      return { ...prev, sierra1: { ...prev.sierra1, pmtData: nextVal } };
    }),
    sierra2: (updater) => setEstadoTallerPMT(prev => {
      const prevVal = prev.sierra2.pmtData;
      const nextVal = typeof updater === 'function' ? updater(prevVal) : updater;
      if (nextVal === prevVal) return prev;
      return { ...prev, sierra2: { ...prev.sierra2, pmtData: nextVal } };
    })
  }), [setEstadoTallerPMT]);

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
            className={`card-title mb-1 mt-1
            ${(esSupervisor && subSeccionTaller === 'pmt' && pestanaActiva !== 'CNC')
                ? ''
                : 'mx-auto'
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
                {Object.keys(estadoTallerPMT).filter(k => k.startsWith('sierra')).map(key => (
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
                  </li>
                )}
              </ul>

              {pestanaActiva !== "CNC" && (
                <Sierra
                  key={`${pestanaActiva}-${operarioId || 'none'}`}
                  areaKey={pestanaActiva}
                  refreshToken={reloadPMT[pestanaActiva] || 0}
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
                  trabajoDefinido={estadoTallerPMT[pestanaActiva].trabajoDefinido}
                  setTrabajoDefinido={val => updateCampoSierra(pestanaActiva, "trabajoDefinido", val)}
                  pmtData={estadoTallerPMT[pestanaActiva].pmtData}
                  setPmtData={setPmtDataMap[pestanaActiva]}
                  reverseCaracteristicas={estadoTallerPMT[pestanaActiva].reverseCaracteristicas}
                  setReverseCaracteristicas={val => updateCampoSierra(pestanaActiva, "reverseCaracteristicas", val)}
                  campoOrdenSecundario={estadoTallerPMT[pestanaActiva].campoOrdenSecundario}
                  setCampoOrdenSecundario={val => updateCampoSierra(pestanaActiva, "campoOrdenSecundario", val)}
                  reverseSecundario={estadoTallerPMT[pestanaActiva].reverseSecundario}
                  setReverseSecundario={val => updateCampoSierra(pestanaActiva, "reverseSecundario", val)}
                  filtroConjunto={estadoTallerPMT[pestanaActiva].filtroConjunto}
                  setFiltroConjunto={(val) => updateCampoSierra(pestanaActiva, "filtroConjunto", val)}
                  conjuntosDisponibles={estadoTallerPMT[pestanaActiva].conjuntosDisponibles}
                  setConjuntosDisponibles={(val) => updateCampoSierra(pestanaActiva, "conjuntosDisponibles", val)}
                  puedeVer={esTaller || puedeVerSupervisor}
                  seleccionadoId={operarioId}
                  trabajoId={estadoTallerPMT[pestanaActiva].trabajoId}
                  estadoTrabajo={estadoTallerPMT[pestanaActiva].estadoTrabajo}
                  setEstadoTrabajo={val => updateCampoSierra(pestanaActiva, "estadoTrabajo", val)}
                />
              )}

              {!esTaller && pestanaActiva === 'CNC' && (
                <CNC
                  combinaciones={estadoTallerPMT.CNC.combinaciones}
                  setCombinaciones={val => updateCampoCNC("combinaciones", val)}
                  equiposPorOt={estadoTallerPMT.CNC.equiposPorOt}
                  setEquiposPorOt={(updater) => setEquiposPorOtCNC(updater)}
                  titulo="CNC"
                  trabajoDefinido={estadoTallerPMT.CNC.trabajoDefinido}
                  setTrabajoDefinido={val => updateCampoCNC("trabajoDefinido", val)}
                  pmtData={estadoTallerPMT.CNC.pmtData}
                  setPmtData={val => updateCampoCNC("pmtData", val)}
                  reverseCaracteristicas={estadoTallerPMT.CNC.reverseCaracteristicas}
                  setReverseCaracteristicas={val => updateCampoCNC("reverseCaracteristicas", val)}
                  campoOrdenSecundario={estadoTallerPMT.CNC.campoOrdenSecundario}
                  setCampoOrdenSecundario={val => updateCampoCNC("campoOrdenSecundario", val)}
                  reverseSecundario={estadoTallerPMT.CNC.reverseSecundario}
                  setReverseSecundario={val => updateCampoCNC("reverseSecundario", val)}
                  filtroConjunto={estadoTallerPMT.CNC.filtroConjunto}
                  setFiltroConjunto={(val) => updateCampoCNC("filtroConjunto", val)}
                  conjuntosDisponibles={estadoTallerPMT.CNC.conjuntosDisponibles}
                  setConjuntosDisponibles={(val) => updateCampoCNC("conjuntosDisponibles", val)}
                />
              )}
            </>
          )}

          {subSeccionTaller === 'mh' && esSupervisor && (
            <Pmt_MH />
          )}

          {subSeccionTaller === 'historial' && esSupervisor && (
            <TrabajosCompletados />
          )}

        </div>
      </div>
    </div>
  );
};

export default ListadoTaller;
