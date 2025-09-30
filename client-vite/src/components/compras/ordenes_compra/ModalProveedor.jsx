import React, { useState } from "react";
import { api } from "../../../context/api"; 

const ModalProveedor = ({ show, onClose, onCreated }) => {
  const [nombre, setNombre] = useState("");
  const [rut, setRut] = useState("");
  const [contacto, setContacto] = useState("");
  const [forma_pago, setFormaPago] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setNombre("");
    setRut("");
    setContacto("");
    setFormaPago("");
    setError("");
  };

  const crear = async () => {
    setError("");
    if (!nombre.trim()) {
      setError("El nombre es obligatorio");
      return;
    }
    try {
      setSaving(true);
      const { data } = await api.post("/proveedor/create", { nombre, rut, contacto, forma_pago });
      onCreated?.(data);
      reset();
      onClose?.();
    } catch (e) {
      console.error(e);
      setError("No se pudo crear el proveedor");
    } finally {
      setSaving(false);
    }
  };

  if (!show) return null;

  return (
    <div className="modal d-block" tabIndex="-1" style={{ background: "rgba(0,0,0,.5)" }}>
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h6 className="modal-title">Nuevo proveedor</h6>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger py-1">{error}</div>}

            <div className="mb-2">
              <label className="form-label">Nombre *</label>
              <input
                className="form-control form-control-sm"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            </div>

            <div className="mb-2">
              <label className="form-label">RUT</label>
              <input
                className="form-control form-control-sm"
                value={rut}
                onChange={(e) => setRut(e.target.value)}
              />
            </div>

            <div className="mb-2">
              <label className="form-label">Contacto</label>
              <input
                className="form-control form-control-sm"
                value={contacto}
                onChange={(e) => setContacto(e.target.value)}
              />
            </div>

            <div className="mb-2">
              <label className="form-label">Forma de Pago</label>
              <input
                className="form-control form-control-sm"
                value={forma_pago}
                onChange={(e) => setFormaPago(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button className="btn btn-outline-secondary btn-sm" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button className="btn btn-primary btn-sm" onClick={crear} disabled={saving}>
              {saving ? "Creando..." : "Crear proveedor"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModalProveedor;
