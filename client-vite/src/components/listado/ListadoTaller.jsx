import React, { useEffect, useMemo, useState, useRef } from 'react';
import Sierra from "./listadotaller/sierra/Sierra";
import CNC from './listadotaller/cnc/CNC';
import Pmt_MH from './listadotaller/pmt-mh/Pmt_MH';
import '../../css/Tables.css';
import { useAuth } from '../../context/AuthContext';
import { upsertTrabajo, obtenerActivas } from '../../context/trabajoTallerApi';
import { api } from '../../context/api';
import { io } from 'socket.io-client';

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
  const [reloadPMT, setReloadPMT] = useState({ sierra1: 0, sierra2: 0 });


  const getSocketUrl = () => {
    if (import.meta.env.VITE_SOCKET_URL) {
      return import.meta.env.VITE_SOCKET_URL;
    }
    
    const apiBase = import.meta.env.VITE_API_BASE || api?.defaults?.baseURL || '';
    
    try {
      const url = new URL(apiBase, window.location.origin);
      return url.origin;
    } catch {
      return window.location.origin;
    }
  };

  const SOCKET_URL = getSocketUrl();
  const socketEnabledRef = useRef(true);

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
    });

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

  const mapTrabajosToEstado = (trabajos, equiposMap = {}) => {
    const base = { sierra1: crearBase(), sierra2: crearBase(), CNC: crearBase() };
    const seen = new Set();
  
    for (const pack of trabajos || []) {
      const area = pack.trabajo.area;
      const destino = base[area];
      if (!destino) continue;
  
      if (seen.has(area)) continue;
      seen.add(area);
  
      const combos = (pack.items || []).map(it => {
        const equipoReal = (equiposMap[it.ot_id] || []).find(e => e.id_equipo === it.equipo_id);
        return {
          ot: {
            value: it.ot_id,
            label: `OT ${it.nro_ot ?? it.ot ?? it.ot_id}`
          },
          equipo: {
            value: it.equipo_id,
            label: equipoReal
              ? `${equipoReal.nro_equipo} - ${equipoReal.nombre_equipo}`
              : (it.nro_equipo ? `${it.nro_equipo}${it.nombre_equipo ? ' - ' + it.nombre_equipo : ''}` : `Equipo ${it.equipo_id}`),
            raw: equipoReal ?? (it.nro_equipo ? { nro_equipo: it.nro_equipo, nombre_equipo: it.nombre_equipo } : undefined)
          },
          conjuntos: it.todos_conjuntos ? null : { value: it.conjunto, label: it.conjunto }
        };
      });
  
      const ordenados = normalizeCombos(combos);
  
      destino.combinaciones = ordenados.length
        ? ordenados
        : [{ ot: null, equipo: null, conjuntos: null }];
  
      destino.trabajoDefinido = ordenados.length > 0;
    }
  
    return base;
  };
  

  useEffect(() => {
    if (!esSupervisor) return;
    setEstadoTallerPMT(prev => ({
      ...prev,
      sierra1: {
        ...prev.sierra1,
        combinaciones: [{ ot: null, equipo: null, conjuntos: null }],
        pmtData: [],
        trabajoDefinido: false
      },
      sierra2: {
        ...prev.sierra2,
        combinaciones: [{ ot: null, equipo: null, conjuntos: null }],
        pmtData: [],
        trabajoDefinido: false
      },
    }));
    lastSigRef.current = "";
  }, [esSupervisor, operarioId, setEstadoTallerPMT]);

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

  useEffect(() => {
    if (!esSupervisor || !operarioId) return;
    let stopped = false;

    const cargar = async () => {
      try {
        const { data } = await obtenerActivas({ usuario: Number(operarioId), incluirCompletados: true });
        const sig = signTrabajos(data.trabajos);
        if (sig === lastSigRef.current) return;
        lastSigRef.current = sig;

        const otIds = [...new Set((data.trabajos || []).flatMap(t =>
          (t.items || []).map(it => it.ot_id).filter(Boolean)
        ))];
        const equiposMap = {};
        await Promise.all(otIds.map(async (otId) => {
          try {
            const res = await api.get(`/equipo/ot/${otId}`);
            equiposMap[otId] = res.data || [];
          } catch { equiposMap[otId] = []; }
        }));

        const next = mapTrabajosToEstado(data.trabajos, equiposMap);
        setEstadoTallerPMT(prev => {
          const isFreshState = (combos) =>
            combos.length === 1 && !combos[0]?.ot && !combos[0]?.equipo;

          let changed = false;
          const out = { ...prev };
          for (const k of ['sierra1', 'sierra2']) {
            const prevComb = prev[k]?.combinaciones || [];
            const nextComb = next[k]?.combinaciones || [];
            const supervisorEditando = !prev[k]?.trabajoDefinido && !isFreshState(prevComb);
            if (supervisorEditando) continue;

            if (!sameCombos(prevComb, nextComb)) {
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
  }, [esSupervisor, operarioId, setEstadoTallerPMT]);

  useEffect(() => {
    if (loading || !esTaller) return;

    const userId = authUser?.sub || authUser?.id || authUser?.id_usuario;
    if (!userId) return;

    let stopped = false;

    const cargarDatosIniciales = async () => {
      try {
        const { data } = await obtenerActivas({ usuario: userId, incluirCompletados: true });
        const sig = signTrabajos(data.trabajos);
        if (sig === lastSigRef.current) {
          if (!stopped) setAsignLoaded(true);
          return;
        }
        lastSigRef.current = sig;

        const otIds = [...new Set((data.trabajos || []).flatMap(t =>
          (t.items || []).map(it => it.ot_id).filter(Boolean)
        ))];
        const equiposMap = {};
        await Promise.all(otIds.map(async (otId) => {
          try {
            const res = await api.get(`/equipo/ot/${otId}`);
            equiposMap[otId] = res.data || [];
          } catch { equiposMap[otId] = []; }
        }));

        const next = mapTrabajosToEstado(data.trabajos, equiposMap);

        setEstadoTallerPMT(prev => {
          let changed = false;
          const out = { ...prev };
          const equiposPorOtActualizado = { ...prev };
          for (const key of Object.keys(next)) {
            if (key === 'CNC') continue; 
            const prevComb = prev[key]?.combinaciones ?? [];
            const nextComb = next[key]?.combinaciones ?? [];
            if (!sameCombos(prevComb, nextComb)) {
              out[key] = { ...prev[key], ...next[key] };
              changed = true;
            }
          }
          return changed ? out : prev;
        });

        setEstadoTallerPMT(prev => {
          const out = { ...prev };
          let changed = false;
          for (const [otId, equipos] of Object.entries(equiposMap)) {
            const otIdNum = Number(otId);
            for (const key of ['sierra1', 'sierra2']) {
              if (!(out[key]?.equiposPorOt?.[otIdNum])) {
                out[key] = {
                  ...out[key],
                  equiposPorOt: { ...out[key]?.equiposPorOt, [otIdNum]: equipos }
                };
                changed = true;
              }
            }
          }
          return changed ? out : prev;
        });

      } finally {
        if (!stopped) setAsignLoaded(true);
      }
    };

    cargarDatosIniciales();

    return () => { stopped = true; };
  }, [loading, esTaller, authUser, setEstadoTallerPMT]);

  useEffect(() => {
    if (loading || !esTaller || !asignLoaded) return;

    const userId = authUser?.sub || authUser?.id || authUser?.id_usuario;
    if (!userId) return;

    let stopped = false;
    let socket = null;
    let failCount = 0;
    const MAX_FAILS = 3;

    const tick = async () => {
      if (stopped) return;
      try {
        const { data } = await obtenerActivas({ usuario: userId, incluirCompletados: true });
        const sig = signTrabajos(data.trabajos);
        if (sig === lastSigRef.current) return;
        lastSigRef.current = sig;

        const otIds = [...new Set((data.trabajos || []).flatMap(t =>
          (t.items || []).map(it => it.ot_id).filter(Boolean)
        ))];
        const equiposMap = {};
        await Promise.all(otIds.map(async (otId) => {
          try {
            const res = await api.get(`/equipo/ot/${otId}`);
            equiposMap[otId] = res.data || [];
          } catch { equiposMap[otId] = []; }
        }));

        const next = mapTrabajosToEstado(data.trabajos, equiposMap);

        setEstadoTallerPMT(prev => {
          let changed = false;
          const out = { ...prev };
          for (const key of Object.keys(next)) {
            if (key === 'CNC') continue; 
            const prevComb = prev[key]?.combinaciones ?? [];
            const nextComb = next[key]?.combinaciones ?? [];
            if (!sameCombos(prevComb, nextComb)) {
              out[key] = { ...prev[key], ...next[key] };
              changed = true;
            }
          }
          return changed ? out : prev;
        });
      } catch (err) {
        console.error("Error en tick:", err);
      }
    };

    if (socketEnabledRef.current) {
      try {
        socket = io(SOCKET_URL, {
          transports: ["websocket", "polling"],
          withCredentials: true,
          path: "/socket.io",
          reconnectionAttempts: 3,
          reconnectionDelay: 2000,
          timeout: 5000,
        });

        socket.on('connect', () => {
          failCount = 0;
          socket.emit('join', { userId, areas: ['sierra1', 'sierra2'] });
        });

        socket.on('connect_error', (err) => {
          failCount++;
          if (failCount >= MAX_FAILS) {
            console.warn('Socket deshabilitado después de múltiples fallos. Usando solo polling.');
            socketEnabledRef.current = false;
            socket?.disconnect();
          }
        });

        socket.on('trabajo.update', ({ area }) => {
          setReloadPMT(prev => ({ ...prev, [area]: (prev[area] || 0) + 1 }));
          tick();
        });

        socket.on('pmt.update', ({ area }) => {
          setReloadPMT(prev => ({ ...prev, [area]: (prev[area] || 0) + 1 }));
        });
      } catch (err) {
        console.warn('Error creando socket, usando solo polling:', err);
        socketEnabledRef.current = false;
      }
    }

    const intervalId = setInterval(tick, 6000);

    return () => {
      stopped = true;
      clearInterval(intervalId);
      socket?.disconnect();
    };
  }, [loading, esTaller, asignLoaded, authUser, setEstadoTallerPMT, SOCKET_URL]);

  const estadoRef = useRef(estadoTallerPMT);
  useEffect(() => { estadoRef.current = estadoTallerPMT; }, [estadoTallerPMT]);

  useEffect(() => {
    if (!esSupervisor || !socketEnabledRef.current) return;

    let socket = null;
    let failCount = 0;
    const MAX_FAILS = 3;

    try {
      socket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
        withCredentials: true,
        path: "/socket.io",
        reconnectionAttempts: 3,
        reconnectionDelay: 2000,
        timeout: 5000,
      });

      socket.on('connect_error', (err) => {
        failCount++;
        if (failCount >= MAX_FAILS) {
          console.warn('Socket supervisor deshabilitado. Usando solo polling.');
          socketEnabledRef.current = false;
          socket?.disconnect();
        }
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
    } catch (err) {
      console.warn('Error creando socket supervisor:', err);
    }

    return () => {
      socket?.disconnect();
    };
  }, [esSupervisor, SOCKET_URL]);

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
      const area = pestanaActiva;
      
      const resp = await upsertTrabajo({
        usuario_taller_id: Number(operarioId),
        area,
        items,
        mode: "replace"
      });
      
      console.log("Respuesta completa:", resp); 
      
      const data = resp?.data || resp;
      
      if (data?.trabajo || data?.items?.length > 0) {
        if (data?.itemsCompletados?.length) {
          const det = data.itemsCompletados.join('\n');
          alert(`Trabajo asignado.\n\nSe omitieron por estar completados:\n${det}`);
        } else {
          alert(`Trabajo asignado correctamente al operario`);
        }
      } else {
        alert("No se pudo asignar el trabajo - respuesta vacía");
      }
    } catch (err) {
      console.error("Error en handleAsignar:", err);
      alert("No se pudo asignar el trabajo: " + (err.message || "Error desconocido"));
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

  const setPmtDataMap = React.useMemo(() => ({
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
      <div className="container-fluid py-3">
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
    <div className="container-fluid py-3">
      <div className="card shadow text-center">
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
                <li className="nav-item">
                    <button
                      className={`nav-link ${pestanaActiva === 'CNC' ? 'active' : ""}`}
                      onClick={() => setPestanaActiva('CNC')}
                    >
                      CNC
                    </button>
                </li>              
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
                  trabajoDefinido={sierraState[pestanaActiva].trabajoDefinido}
                  setTrabajoDefinido={val => updateCampoSierra(pestanaActiva, "trabajoDefinido", val)}
                  pmtData={sierraState[pestanaActiva].pmtData}
                  setPmtData={setPmtDataMap[pestanaActiva]}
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
                  puedeVer={esTaller || puedeVerSupervisor}
                  seleccionadoId={operarioId}
                />
              )}

              {pestanaActiva === 'CNC' && sierraState.CNC && (
                <CNC
                  combinaciones={sierraState.CNC.combinaciones}
                  setCombinaciones={val => updateCampoCNC("combinaciones", val)}
                  equiposPorOt={sierraState.CNC.equiposPorOt}
                  setEquiposPorOt={(updater) => setEquiposPorOtCNC(updater)}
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

          {subSeccionTaller === 'mh' && (
            <Pmt_MH />
          )}
        </div>
      </div>
    </div>
  );
};

export default ListadoTaller;