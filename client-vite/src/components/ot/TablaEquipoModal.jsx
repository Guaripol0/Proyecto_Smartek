import React from 'react';
import { useNavigate } from 'react-router-dom';

const TablaEquipoModal = ({ equipoList, editarDatos, eliminarDatos, simple = false, otData }) => {
  const navigate = useNavigate();
  const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL"));

  const calcularAvanceEquipo = (equipo) => {
    const pmt = Number(equipo.avance_pmt ?? 0);
    const estructura = Number(equipo.avance_estructura ?? 0);
    const mh = Number(equipo.avance_mh ?? 0);
    const integracion = Number(equipo.avance_integracion ?? 0);
    const electrico = Number(equipo.avance_electrico ?? 0);
    
    const fabricacion = (pmt + estructura + mh + integracion + electrico) / 5;
    const compras = Number(equipo.avance_compras ?? 0);
    const general = (fabricacion + compras) / 2;
    
    return Math.round(general * 10) / 10;
  };

  const cerrarModalYNavegar = (equipo) => {
    const modalId = otData?.id_ot ? `modalOT-${otData.id_ot}` : null;
    
    // Función para limpiar completamente el modal y navegar
    const limpiarYNavegar = () => {
      // Limpiar todos los backdrops
      document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
      // Limpiar clases y estilos del body
      document.body.classList.remove('modal-open');
      document.body.style.removeProperty('overflow');
      document.body.style.removeProperty('padding-right');
      // Limpiar el modal mismo
      if (modalId) {
        const modalEl = document.getElementById(modalId);
        if (modalEl) {
          modalEl.classList.remove('show');
          modalEl.style.display = 'none';
          modalEl.setAttribute('aria-hidden', 'true');
          modalEl.removeAttribute('aria-modal');
        }
      }
      
      // Navegar al dashboard
      setTimeout(() => {
        navigate('/reportes', { 
          state: { 
            equipoPreseleccionado: equipo,
            otPreseleccionada: otData 
          } 
        });
      }, 50);
    };

    if (modalId && window.bootstrap) {
      const modalElement = document.getElementById(modalId);
      if (modalElement) {
        const modalInstance = window.bootstrap.Modal.getInstance(modalElement);
        if (modalInstance) {
          // Escuchar el evento de modal completamente oculto
          const handleHidden = () => {
            modalElement.removeEventListener('hidden.bs.modal', handleHidden);
            limpiarYNavegar();
          };
          modalElement.addEventListener('hidden.bs.modal', handleHidden);
          
          // Intentar cerrar el modal normalmente
          try {
            modalInstance.hide();
          } catch (e) {
            // Si falla, limpiar manualmente
            limpiarYNavegar();
          }
          return;
        }
      }
    }
    
    // Fallback: limpiar y navegar directamente
    limpiarYNavegar();
  };

  const getColorClase = (porcentaje) => {
    if (porcentaje >= 70) return 'bg-success';
    if (porcentaje >= 40) return 'bg-warning';
    return 'bg-info';
  };

  return (
    <table className="table table-bordered table-sm">
      <thead>
        <tr>
          <th>Nro Equipo</th>
          <th>Nombre Equipo</th>
          <th>Presupuesto</th>
          <th>Costo</th>
          <th style={{ minWidth: 130 }}>% Avance</th>
        </tr>
      </thead>
      <tbody>
        {equipoList.length === 0 ? (
          <tr>
            <td colSpan={5} className="text-center">
              No hay equipos registrados para esta OT.
            </td>
          </tr>
        ) : (
          equipoList.map((equipo, i) => {
            const avance = calcularAvanceEquipo(equipo);
            return (
              <tr key={i}>
                <td>{equipo.nro_equipo}</td>
                <td>{equipo.nombre_equipo}</td>
                <td className='text-end'>${fmt(equipo.presupuesto)}</td>
                <td className='text-end'>${fmt(equipo.costo)}</td>
                <td>
                  <div className="d-flex align-items-center gap-2">
                    <div className="progress flex-grow-1" style={{ height: 16 }}>
                      <div
                        className={`progress-bar ${getColorClase(avance)}`}
                        role="progressbar"
                        style={{ width: `${avance}%` }}
                      >
                        {avance}%
                      </div>
                    </div>
                    <button
                      className="btn btn-sm btn-outline-primary py-0 px-1"
                      onClick={() => cerrarModalYNavegar(equipo)}
                      title="Ver detalle en Dashboard"
                    >
                      <i className="bi bi-graph-up"></i>
                    </button>
                  </div>
                </td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );
};

export default TablaEquipoModal;