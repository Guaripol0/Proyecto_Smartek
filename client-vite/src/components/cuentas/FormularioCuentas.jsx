import React, { useState } from "react";
import { api } from "../../context/api";


const toLabel = (s) =>
  s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

const FormularioCuentas = ({ roles, onCreated }) => {
  const [form, setForm] = useState({
    nombre_usuario: "",
    email: "",
    password: "",
    confirm: "",
    rol: roles[1] || "", // "taller"
  });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const passOk = form.password.length >= 8;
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

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErrors({});
    if (!formOk) return;

    const payload = {
      nombre_usuario: form.nombre_usuario.trim(),
      email: form.email.trim(),
      contrasena: form.password, // backend espera "contrasena"
      rol: form.rol,
    };

    try {
      setLoading(true);
      const res = await api.post("/cuentas/create", payload);

      if (res.status === 201 || res.status === 200) {
        setMsg("Cuenta creada correctamente.");
        setForm({
          nombre_usuario: "",
          email: "",
          password: "",
          confirm: "",
          rol: roles[1] || "",
        });
        if (onCreated) await onCreated();
        setErrors({});
        return;
      }

      setMsg(`Error inesperado (${res.status}).`);
		} catch (err) {
			const resp = err?.response;
			if (!resp) {
				setMsg("No se pudo conectar con el servidor.");
			} else if (resp.status === 400) {
				// … (Zod)
			} else if (resp.status === 409) {
				const msg = resp.data?.message || "Dato duplicado.";
				if (msg.toLowerCase().includes("contraseña")) {
					setErrors(prev => ({ ...prev, password: "Esta contraseña ya está en uso." }));
				} else {
					setErrors(prev => ({ ...prev, email: "Este email ya está registrado." }));
				}
				setMsg(`${msg}`);
			} else {
				setMsg(`Error del servidor: ${resp.status}`);
			}
		} finally{
      setLoading(false);
    }
  };

  return (
    <>
      {msg && <div className="alert alert-info py-2">{msg}</div>}

      <form noValidate onSubmit={onSubmit}>
        <div className="row g-2 align-items-start">
          <div className="col-12 col-md-4">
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

          <div className="col-12 col-md-4">
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="email"
              className={`form-control ${errors.email ? "is-invalid" : ""} form-control-sm`}
              placeholder="Correo"
              value={form.email}
              onChange={onChange}
              required
            />
            <div className="invalid-feedback">{errors.email || "Email inválido."}</div>
          </div>

          <div className="col-12 col-md-4">
            <select
              name="rol"
              className={`form-select ${errors.rol ? "is-invalid" : ""} form-select-sm`}
              value={form.rol}
              onChange={onChange}
              required
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {toLabel(r)}
                </option>
              ))}
            </select>
            <div className="invalid-feedback">{errors.rol || "Selecciona un rol."}</div>
          </div>

          <div className="col-12 col-md-3">
            <input
              type="password"
              name="password"
              className={`form-control ${
                (form.password && !passOk) || errors.contrasena ? "is-invalid" : ""
              } form-control-sm`}
              placeholder="Contraseña (mín. 8)"
              minLength={8}
              value={form.password}
              onChange={onChange}
              autoComplete="new-password"
              required
            />
            <div className="invalid-feedback">{errors.contrasena || "Mínimo 8 caracteres."}</div>
          </div>

          <div className="col-12 col-md-3">
            <input
              type="password"
              name="confirm"
              className={`form-control ${form.confirm && !matchOk ? "is-invalid" : ""} form-control-sm`}
              placeholder="Repetir contraseña"
              value={form.confirm}
              onChange={onChange}
              autoComplete="new-password"
              required
            />
            <div className="invalid-feedback">Las contraseñas no coinciden.</div>
          </div>

          <div className="col-12 col-md-6 d-flex justify-content-end">
            <button className="btn btn-success btn-sm" disabled={!formOk}>
              {loading ? "Creando..." : "Crear cuenta"}
            </button>
          </div>
        </div>
      </form>
    </>
  );
};

export default FormularioCuentas;
