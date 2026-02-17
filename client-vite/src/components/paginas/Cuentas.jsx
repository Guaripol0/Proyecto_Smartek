import React, { useState, useEffect, useCallback } from "react";
import { api } from "../../context/api";
import { useAuth } from "../../context/AuthContext";
import Swal from "sweetalert2";
import FormularioCuentas from "../cuentas/FormularioCuentas";
import TablaCuentas from "../cuentas/TablaCuentas";
import PaginacionCuentas from "../cuentas/PaginacionCuentas";
import "../../css/Tables.css";

const ROLES = ["admin", "supervisor", "taller", "compras", "ingenieria"];

const Cuentas = () => {
  const { usuario, hasRole } = useAuth();
  const esAdmin = hasRole && hasRole("admin");

  const [cuentas, setCuentas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [limite] = useState(10);
  
  const [editando, setEditando] = useState(null);
  const [esMiPerfil, setEsMiPerfil] = useState(false);

  const cargarCuentas = useCallback(async () => {
    setLoading(true);
    try {
      if (esAdmin) {
        const { data } = await api.get(`/cuentas/paged`, {
          params: { page: pagina, limit: limite }
        });
        setCuentas(data.data || []);
        setTotalPaginas(data.totalPages || 1);
      } else {
        const { data } = await api.get(`/cuentas/me`);
        setCuentas(data ? [data] : []);
        setTotalPaginas(1);
      }
    } catch (err) {
      console.error("Error al cargar cuentas:", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudieron cargar las cuentas"
      });
    } finally {
      setLoading(false);
    }
  }, [esAdmin, pagina, limite]);

  useEffect(() => {
    cargarCuentas();
  }, [cargarCuentas]);

  const handleEditar = (cuenta, esMiCuenta = false) => {
    setEditando(cuenta);
    setEsMiPerfil(esMiCuenta);
  };

  const handleCancelEdit = () => {
    setEditando(null);
    setEsMiPerfil(false);
  };

  const handleEliminar = async (cuenta) => {
    if (!esAdmin) return;
    
    if (cuenta.id_usuario === usuario?.sub) {
      Swal.fire({
        icon: "warning",
        title: "Acción no permitida",
        text: "No puedes eliminar tu propia cuenta"
      });
      return;
    }

    const result = await Swal.fire({
      title: "¿Eliminar usuario?",
      html: `Se eliminará la cuenta de <strong>${cuenta.nombre_usuario}</strong>.<br/>Esta acción no se puede deshacer.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6c757d",
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar"
    });

    if (result.isConfirmed) {
      try {
        await api.delete(`/cuentas/delete/${cuenta.id_usuario}`);
        Swal.fire({
          icon: "success",
          title: "Usuario eliminado",
          timer: 1500,
          showConfirmButton: false
        });
        cargarCuentas();
      } catch (err) {
        console.error("Error al eliminar:", err);
        Swal.fire({
          icon: "error",
          title: "Error",
          text: "No se pudo eliminar el usuario"
        });
      }
    }
  };

  return (
    <div className="container-fluid py-3">
      <div className="card shadow">
        <div className="card-header">
          <h5 className="card-title mb-0">
            {esAdmin ? "Gestión de Cuentas" : "Mi Perfil"}
          </h5>
        </div>

        <div className="card-body">
          {(esAdmin || editando) && (
            <div className="mb-4">
              <h6 className="border-bottom pb-2 mb-3">
                {editando
                  ? esMiPerfil
                    ? "Editar mi perfil"
                    : `Editando: ${editando.nombre_usuario}`
                  : "Crear nueva cuenta"}
              </h6>
              <FormularioCuentas
                roles={ROLES}
                onCreated={cargarCuentas}
                editando={editando}
                onCancelEdit={handleCancelEdit}
                esAdmin={esAdmin}
                esMiPerfil={esMiPerfil}
              />
            </div>
          )}

          {esAdmin && <hr className="my-4" />}

          <div>
            <h6 className="border-bottom pb-2 mb-3">
              {esAdmin ? "Usuarios registrados" : "Información de mi cuenta"}
            </h6>

            {loading ? (
              <div className="text-center py-4">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Cargando...</span>
                </div>
              </div>
            ) : (
              <>
                <TablaCuentas
                  cuentaList={cuentas}
                  editarDatos={handleEditar}
                  eliminarDatos={handleEliminar}
                  usuarioActual={usuario}
                  esAdmin={esAdmin}
                />

                {esAdmin && totalPaginas > 1 && (
                  <PaginacionCuentas
                    paginaActual={pagina}
                    totalPaginas={totalPaginas}
                    setPaginaActual={setPagina}
                  />
                )}
              </>
            )}
          </div>

          {!esAdmin && !editando && (
            <div className="alert alert-info mt-3">
              <i className="bi bi-info-circle me-2"></i>
              Puedes editar tu nombre, email y contraseña. Para cambios de rol, contacta a un administrador.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Cuentas;