import React from 'react'
import './Navbar.css'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext';

const Navbar = () => {

	const navigate = useNavigate();

	const handleLogout = () => {
		const confirmLogout = window.confirm("¿Estás seguro que deseas cerrar sesión?");
		if (confirmLogout) {
			localStorage.removeItem("token");
			navigate("/login");
		}
	};
	

	return (
		<div>
			<nav className="navbar navbar-expand-md " style={{ backgroundColor: "#4479d9" }}>
				<div className="container-fluid">
					<Link to='/dashboard'>
						<img src='Logo_smartek.png' alt="Logo smartek" width='200'></img>
					</Link>
					<button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav" aria-controls="navbarNav" aria-expanded="false" aria-label="Toggle navigation">
						<span className="navbar-toggler-icon"></span>
					</button>
					<div className="collapse navbar-collapse" id="navbarNav">
						<ul className="navbar-nav ms-auto">
							<li className="nav-item">
								<Link className="nav-link nav-link-custom" to='/dashboard'>Inicio</Link>
							</li>
							<li className="nav-item">
								<Link className="nav-link nav-link-custom" to='/ot'>OTs</Link>
							</li>
							<li className="nav-item">
								<Link className="nav-link nav-link-custom" to='/equipos'>Equipos</Link>
							</li>
							<li className="nav-item">
								<Link className="nav-link nav-link-custom" to='/listado'>Listados</Link>
							</li>
							<li>
								<Link className="nav-link nav-link-custom" to='/compras'>Compras</Link>
							</li>
						</ul>
						<div className="nav-item ms-auto">
							<button
								className="btn btn-outline-light ms-2"
								onClick={handleLogout}
								title="Cerrar sesión"
							>
								<i className="bi bi-box-arrow-left"></i>
							</button>
						</div>
					</div>
				</div>
			</nav>
		</div>
	)
}

export default Navbar