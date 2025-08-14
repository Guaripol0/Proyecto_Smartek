import React, {useState} from "react";

const Cuentas = () => {

	const [form, setForm] = useState({ email: "", password: "", confirm: "" });

  const passOk = form.password.length >= 8;
  const matchOk = form.password === form.confirm;
  const formOk  = passOk && matchOk && form.email;

  const onChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  return (
		<div className="container">
			<div className="card text-center mt-1">
				<div className="card-header">
					<h5 className="card-title">Registro de Cuentas</h5>
				</div>
				<div className="card-body">
					<form noValidate onSubmit={(e) => { e.preventDefault(); /* submit */ }}>
						<div className="row g-2">
							<div className="col-12 col-md-6">
								<input
									type="email"
									name="email"
									className="form-control"
									placeholder="Correo"
									required
									value={form.email}
									onChange={onChange}
								/>
							</div>

							<div className="col-12 col-md-3">
								<input
									type="password"
									name="password"
									className={`form-control ${form.password && !passOk ? "is-invalid" : ""}`}
									placeholder="Contraseña (mín. 8)"
									required
									minLength={8}
									value={form.password}
									onChange={onChange}
									autoComplete="new-password"
								/>
								<div className="invalid-feedback">Mínimo 8 caracteres.</div>
							</div>

							<div className="col-12 col-md-3">
								<input
									type="password"
									name="confirm"
									className={`form-control ${form.confirm && !matchOk ? "is-invalid" : ""}`}
									placeholder="Repetir contraseña"
									required
									value={form.confirm}
									onChange={onChange}
									autoComplete="new-password"
								/>
								<div className="invalid-feedback">Las contraseñas no coinciden.</div>
							</div>

							<div className="col-12">
								<button className="btn btn-success" disabled={!formOk}>Crear cuenta</button>
							</div>
						</div>
					</form>
				</div>
			</div>
		</div>
  );
};

export default Cuentas;