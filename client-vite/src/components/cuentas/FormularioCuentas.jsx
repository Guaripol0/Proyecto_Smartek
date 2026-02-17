import React, { useState, useEffect } from "react";
import { api } from "../../context/api";

const toLabel = (s) =>
  s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

const FormularioCuentas = ({ 
  roles, 
  onCreated, 
  editando = null, 
  onCancelEdit, 
  esAdmin = false,
  esMiPerfil = false 
}) => {
  const [form, setForm] = useState({
    nombre_usuario: "",
    email: "",
    password: "",
    confirm: "",
    rol: roles[1] || "",
  });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (editando) {
      setForm({
        nombre_usuario: editando.nombre_usuario || "",
        email: editando.email || "",
        password: "",
        confirm: "",
        rol: editando.rol || roles[1] || "",
      });
      setMsg("");
      setErrors({});
    } else {
      setForm({
        nombre_usuario: "",
        email: "",
        password: "",
        confirm: "",
        rol: roles[1] || "",
      });
    }
  }, [editando, roles]);

  const passOk = editando 
    ? (form.password === "" || form.password.length >= 8)
    : form.password.length >= 8;
  
  const matchOk = form.password === form.confirm;
  
  const formOk =
    form.nombre_usuario.trim() &&
    form.email.trim() &&
    form.rol &&
    passOk &&
    matchOk &&
    !loading;

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const resetForm = () => {
    setForm({
      nombre_usuario: "",
      email: "",
      password: "",
      confirm: "",
      rol: roles[1] || "",
    });
    setErrors({});
    setMsg("");
  };

  const handleCancel = () => {
    resetForm();
    if (onCancelEdit) onCancelEdit();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErrors({});
    if (!formOk) return;

    const payload = {
      nombre_usuario: form.nombre_usuario.trim(),
      email: form.email.trim(),
      rol: form.rol,
    };

    if (form.password) {
      payload.contrasena = form.password;
    }

    try {
      setLoading(true);
      
      let res;
      if (editando) {
        res = await api.put(`/cuentas/update/${editando.id_usuario}`, payload);
        if (res.status === 200) {
          setMsg(esMiPerfil ? "Perfil actualizado correctamente." : "Usuario actualizado correctamente.");
          if (onCreated) await onCreated();
          if (onCancelEdit) onCancelEdit();
        }
      } else {
        res = await api.post("/cuentas/create", payload);
        if (res.status === 201 || res.status === 200) {
          setMsg("Cuenta creada correctamente.");
          resetForm();
          if (onCreated) await onCreated();
        }
      }
    } catch (err) {
      const resp = err?.response;
      if (!resp) {
        setMsg("No se pudo conectar con el servidor.");
      } else if (resp.status === 400) {
        const issues = resp.data?.errors || [];
        const newErrors = {};
        issues.forEach((i) => {
          newErrors[i.path] = i.message;
        });
        setErrors(newErrors);
        setMsg("Corrige los errores del formulario.");
      } else if (resp.status === 409) {
        const msg = resp.data?.message || "Dato duplicado.";
        setErrors((prev) => ({ ...prev, email: "Este email ya está registrado." }));
        setMsg(msg);
      } else {
        setMsg(`Error del servidor: ${resp.status}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const puedeEditarRol = esAdmin && !esMiPerfil;

  return (
    <>
      {msg && (
        <div className={`alert ${msg.includes("correctamente") ? "alert-success" : "alert-info"} py-2`}>
          {msg}
        </div>
      )}

      <form noValidate onSubmit={onSubmit}>
        <div className="row g-2 align-items-start">
          {/* Nombre de usuario */}
          <div className="col-12 col-md-3">
            <label className="form-label small mb-1">Nombre de usuario</label>
            <input
              type="text"
              name="nombre_usuario"
              className={`form-control ${errors.nombre_usuario ? "is-invalid" : ""} form-control-sm`}
              placeholder="Nombre de usuario"
              value={form.nombre_usuario}
              onChange={onChange}
              required
            />
            <div className="invalid-feedback">{errors.nombre_usuario || "Requerido."}</div>
          </div>

          {/* Email */}
          <div className="col-12 col-md-3">
            <label className="form-label small mb-1">Correo electrónico</label>
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="email"
              className={`form-control ${errors.email ? "is-invalid" : ""} form-control-sm`}
              placeholder="correo@ejemplo.com"
              value={form.email}
              onChange={onChange}
              required
            />
            <div className="invalid-feedback">{errors.email || "Email inválido."}</div>
          </div>

          {/* Rol - Solo editable por admins y no en su propio perfil */}
          <div className="col-12 col-md-2">
            <label className="form-label small mb-1">Rol</label>
            <select
              name="rol"
              className={`form-select ${errors.rol ? "is-invalid" : ""} form-select-sm`}
              value={form.rol}
              onChange={onChange}
              disabled={!puedeEditarRol && editando}
              required
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {toLabel(r)}
                </option>
              ))}
            </select>
            {!puedeEditarRol && editando && (
              <small className="text-muted">Solo admins pueden cambiar roles</small>
            )}
            <div className="invalid-feedback">{errors.rol || "Selecciona un rol."}</div>
          </div>

          {/* Contraseña */}
          <div className="col-12 col-md-2">
            <label className="form-label small mb-1">
              {editando ? "Nueva contraseña" : "Contraseña"}
            </label>
            <input
              type="password"
              name="password"
              className={`form-control ${
                (form.password && !passOk) || errors.contrasena ? "is-invalid" : ""
              } form-control-sm`}
              placeholder={editando ? "Dejar vacío para mantener" : "Mín. 8 caracteres"}
              minLength={8}
              value={form.password}
              onChange={onChange}
              autoComplete="new-password"
              required={!editando}
            />
            <div className="invalid-feedback">{errors.contrasena || "Mínimo 8 caracteres."}</div>
          </div>

          {/* Confirmar contraseña */}
          <div className="col-12 col-md-2">
            <label className="form-label small mb-1">Confirmar</label>
            <input
              type="password"
              name="confirm"
              className={`form-control ${form.confirm && !matchOk ? "is-invalid" : ""} form-control-sm`}
              placeholder="Repetir contraseña"
              value={form.confirm}
              onChange={onChange}
              autoComplete="new-password"
              required={!editando || form.password.length > 0}
            />
            <div className="invalid-feedback">Las contraseñas no coinciden.</div>
          </div>
        </div>

        {/* Botones */}
        <div className="row mt-3">
          <div className="col-12 d-flex justify-content-end gap-2">
            {editando && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={handleCancel}
              >
                Cancelar
              </button>
            )}
            <button className="btn btn-success btn-sm" disabled={!formOk}>
              {loading
                ? editando
                  ? "Guardando..."
                  : "Creando..."
                : editando
                ? "Guardar cambios"
                : "Crear cuenta"}
            </button>
          </div>
        </div>
      </form>
    </>
  );
};

export default FormularioCuentas;