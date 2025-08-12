import React from 'react';
import './Navbar.css';
import { Link, useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';


const Navbar = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    Swal.fire({
      title: '¿Cerrar sesión?',
      text: "Tu sesión se cerrará y deberás volver a iniciar sesión.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6c757d',
    }).then((result) => {
      if (result.isConfirmed) {
        localStorage.removeItem("token");
        sessionStorage.removeItem("token");
        navigate("/");
      }
    });
  };

  const closeAndGo = (to) => (e) => {
    e.preventDefault();
    const el = document.getElementById('offcanvasNavbar');

    const inst = window.bootstrap?.Offcanvas.getInstance(el) ||
      (window.bootstrap ? new window.bootstrap.Offcanvas(el) : null);
    if (!inst) return navigate(to);

    const onHidden = () => {
      el.removeEventListener('hidden.bs.offcanvas', onHidden);
      document.querySelectorAll('.offcanvas-backdrop').forEach(b => b.remove());
      document.body.classList.remove('offcanvas-open');
      document.body.style.removeProperty('overflow');
      document.body.style.removeProperty('paddingRight');
      navigate(to);
    };

    el.addEventListener('hidden.bs.offcanvas', onHidden, { once: true });
    inst.hide();
  };




  return (
    <nav className="navbar navbar-expand-md" style={{ backgroundColor: "#4479d9" }}>
      <div className="container-fluid position-relative d-flex justify-content-between align-items-center">

        {/* Botón menú (solo móvil) */}
        <button
          className="btn btn-outline-light d-md-none"
          type="button"
          data-bs-toggle="offcanvas"
          data-bs-target="#offcanvasNavbar"
          aria-controls="offcanvasNavbar"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        {/* Logo centrado */}
        <div className="mx-auto">
          <Link to='/dashboard'>
            <img src='/Logo_smartek.png' alt="Logo smartek" width='200' />
          </Link>
        </div>

        {/* Botón logout (siempre visible arriba a la derecha) */}
        <button
          className="btn btn-outline-light"
          onClick={handleLogout}
          title="Cerrar sesión"
        >
          <i className="bi bi-box-arrow-left"></i>
        </button>

        {/* Menú horizontal (solo visible en pantallas medianas o grandes) */}
        <div className="d-none d-md-flex position-absolute start-0 ms-4 gap-4">
          <Link className="nav-link nav-link-custom text-white" to='/dashboard'>Inicio</Link>
          <Link className="nav-link nav-link-custom text-white" to='/ot'>OTs</Link>
          <Link className="nav-link nav-link-custom text-white" to='/equipos'>Equipos</Link>
          <Link className="nav-link nav-link-custom text-white" to='/listado'>Listados</Link>
          <Link className="nav-link nav-link-custom text-white" to='/compras'>Compras</Link>
        </div>

        {/* Offcanvas lateral (solo móvil) */}
        <div
          className="offcanvas offcanvas-start d-md-none"
          tabIndex="-1"
          id="offcanvasNavbar"
          aria-labelledby="offcanvasNavbarLabel"
        >
          <div className="offcanvas-header">
            <h5 className="offcanvas-title" id="offcanvasNavbarLabel">Menú</h5>
            <button type="button" className="btn-close" data-bs-dismiss="offcanvas" aria-label="Cerrar"></button>
          </div>
          <div className="offcanvas-body">
            <ul className="navbar-nav">
              <li>
                <button
                  type="button"
                  className="nav-link btn btn-link text-start"
                  data-bs-dismiss="offcanvas"
                  onClick={() => setTimeout(() => navigate('/dashboard'), 180)}
                >
                  Inicio
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className="nav-link btn btn-link text-start"
                  data-bs-dismiss="offcanvas"
                  onClick={() => setTimeout(() => navigate('/ot'), 180)}
                >
                  OTs
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className="nav-link btn btn-link text-start"
                  data-bs-dismiss="offcanvas"
                  onClick={() => setTimeout(() => navigate('/equipos'), 180)}
                >
                  Equipos
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className="nav-link btn btn-link text-start"
                  data-bs-dismiss="offcanvas"
                  onClick={() => setTimeout(() => navigate('/listado'), 180)}
                >
                  Listados
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className="nav-link btn btn-link text-start"
                  data-bs-dismiss="offcanvas"
                  onClick={() => setTimeout(() => navigate('/compras'), 180)}
                >
                  Compras
                </button>
              </li>
            </ul>
          </div>
        </div>

      </div>
    </nav>
  );
};

export default Navbar;
