import React, { useEffect, useState, useCallback } from "react";
import { api } from "../../context/api";
import FormularioCuentas from "../cuentas/FormularioCuentas";
import TablaCuentas from "../cuentas/TablaCuentas";
import PaginacionCuentas from "../cuentas/PaginacionCuentas";
import Swal from "sweetalert2";

export default function Cuentas() {
  const DEFAULT_ROLES = ["admin", "taller", "supervisor", "compras", "ingenieria"];

  const [cuentaList, setCuentaList] = useState([]);
  const [paginaActual, setPaginaActual] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [limite] = useState(10);
	const [editUser, setEditUser] = useState(null);
	const [saving, setSaving] = useState(false);
	const [msgEdit, setMsgEdit] = useState("");

  const cargarUsuarios = useCallback(async () => {
    const base = `/cuentas/paged`;
    const url = `${base}?page=${paginaActual}&limit=${limite}`;

    const res = await api.get(url);
    setCuentaList(res.data.data || []);
    setTotalPaginas(res.data.totalPages || 1);
  }, [paginaActual, limite]);

  useEffect(() => {
    cargarUsuarios();
  }, [cargarUsuarios]);

	const editarDatos = (u) => {
    setMsgEdit("");
    setEditUser({ ...u, password: "" });
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  };

  const eliminarDatos = async (u) => {
		if (!u?.id_usuario || isNaN(u.id_usuario)) {
			Swal.fire('ID inválido', 'No se encontró un id de usuario válido.', 'warning');
			return;
		}
	
		Swal.fire({
			icon: 'warning',
			title: 'Eliminar usuario',
			html: `¿Estás seguro de eliminar a <b>${u.nombre_usuario}</b>?`,
			showCancelButton: true,
			confirmButtonText: 'Sí, eliminar',
			cancelButtonText: 'Cancelar',
		}).then(async ({ isConfirmed }) => {
			if (!isConfirmed) return;
	
			try {
				await api.delete(`/cuentas/delete/${u.id_usuario}`);
	
				Swal.fire({
					icon: 'success',
					title: 'Usuario eliminado',
					html: `El usuario <b>${u.nombre_usuario}</b> fue eliminado correctamente.`,
					timer: 900,
					timerProgressBar: true,
					showConfirmButton: false,
				});
	
				cargarUsuarios(); 
			} catch (error) {
				const { response } = error || {};
				if (response?.status === 404) {
					Swal.fire('No encontrado', 'El usuario no existe (404).', 'warning');
				} else if (response?.status === 400) {
					Swal.fire('No permitido', response.data || 'No se puede eliminar.', 'warning');
				} else {
					Swal.fire('Error', 'Ocurrió un problema al eliminar el usuario.', 'error');
				}
			}
		});
  };

	const guardarEdicion = async (e) => {
		e.preventDefault();
		if (!editUser) return;
		setSaving(true);
	
		const payload = {
			nombre_usuario: editUser.nombre_usuario?.trim(),
			email: editUser.email?.trim(),
			rol: editUser.rol,
			...(editUser.password ? { contrasena: editUser.password } : {}),
		};
	
		try {
			await api.put(`/cuentas/update/${editUser.id_usuario}`, payload);
	
			await Swal.fire({
				icon: 'success',
				title: 'Usuario actualizado',
				html: `Se guardaron los cambios de <b>${editUser.nombre_usuario}</b>.`,
				timer: 900,
				timerProgressBar: true,
				showConfirmButton: false,
			});
	
			setEditUser(null);
			cargarUsuarios();
		} catch (err) {
			const resp = err?.response;
			if (resp?.status === 400) {
				// … (Zod)
			} else if (resp?.status === 409) {
				const msg = resp.data?.message || "Dato duplicado.";
				Swal.fire('No permitido', msg, 'warning');
			} else {
				Swal.fire('Error', 'Ocurrió un problema al actualizar el usuario.', 'error');
			}
		} finally {
			setSaving(false);
		}
	};
	

  return (
    <div className="container">
      <div className="card text-center mt-3">
        <div className="card-header">
          <h5 className="card-title">Registro de Cuentas</h5>
        </div>
        <div className="card-body">
          <FormularioCuentas
            roles={DEFAULT_ROLES}
            onCreated={cargarUsuarios}
          />
        </div>

        {/* Listado de usuarios */}
        <div className="card-body">
          <h5 className="card-title">Usuarios</h5>
					<TablaCuentas
            cuentaList={cuentaList}
            editarDatos={editarDatos}
            eliminarDatos={eliminarDatos}
          />
          <PaginacionCuentas
            paginaActual={paginaActual}
            totalPaginas={totalPaginas}
            setPaginaActual={setPaginaActual}
          />

					{editUser && (
            <div className="mt-4 text-start">
              <h6>Editar usuario</h6>
              {msgEdit && <div className="alert alert-info py-2">{msgEdit}</div>}

              <form onSubmit={guardarEdicion} className="row g-2">
                <div className="col-12 col-md-3">
                  <label className="form-label">Nombre</label>
                  <input
                    className="form-control form-control-sm"
                    value={editUser.nombre_usuario || ""}
                    onChange={(e) => setEditUser(s => ({ ...s, nombre_usuario: e.target.value }))}
                    required
                  />
                </div>

                <div className="col-12 col-md-3">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-control form-control-sm"
                    value={editUser.email || ""}
                    onChange={(e) => setEditUser(s => ({ ...s, email: e.target.value }))}
                    required
                  />
                </div>

                <div className="col-12 col-md-2">
                  <label className="form-label">Rol</label>
                  <select
                    className="form-select form-select-sm"
                    value={editUser.rol || ""}
                    onChange={(e) => setEditUser(s => ({ ...s, rol: e.target.value }))}
                    required
                  >
                    {DEFAULT_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>

                <div className="col-12 col-md-2">
                  <label className="form-label">Nueva contraseña</label>
                  <input
                    type="password"
                    className="form-control form-control-sm"
                    placeholder="(opcional)"
                    value={editUser.password || ""}
                    onChange={(e) => setEditUser(s => ({ ...s, password: e.target.value }))}
                    minLength={8}
                  />
                  <div className="form-text">Déjalo vacío para no cambiarla.</div>
                </div>

                <div className="col-12 col-md-2 d-flex align-items-end gap-2">
                  <button className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? "Guardando..." : "Guardar"}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditUser(null)}>
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
