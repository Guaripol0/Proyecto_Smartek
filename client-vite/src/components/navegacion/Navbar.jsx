import React from 'react';
import './Navbar.css';
import { Link, useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { useAuth } from '../../context/AuthContext';

const Navbar = () => {
  const navigate = useNavigate();
  const { logout, hasRole } = useAuth();
  const comprasEnabled =
    String(import.meta.env.VITE_FEATURE_COMPRAS || '')
      .trim()
      .toLowerCase() === 'on';
  const isTaller = hasRole && hasRole("taller");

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
        logout();
        const oc = document.querySelector(".offcanvas.show");
        if (oc && window.bootstrap) window.bootstrap.Offcanvas.getInstance(oc)?.hide();
        navigate("/", { replace: true });
      }
    });
  };

  return (
    <nav className="navbar navbar-expand-md" style={{ backgroundColor: "#4479d9" }}>
      <div className="container-fluid position-relative d-flex justify-content-between align-items-center">

        {!isTaller && (
          <button
            className="btn btn-outline-light d-md-none"
            type="button"
            data-bs-toggle="offcanvas"
            data-bs-target="#offcanvasNavbar"
            aria-controls="offcanvasNavbar"
          >
            <span className="navbar-toggler-icon"></span>
          </button>
        )}

        <div className="mx-auto">
          <Link to='/dashboard'>
            <img src='/Logo_smartek.png' alt="Logo smartek" width='200' />
          </Link>
        </div>

        <button
          className="btn btn-outline-light"
          onClick={handleLogout}
          title="Cerrar sesión"
        >
          <i className="bi bi-box-arrow-left"></i>
        </button>

        {/* Menú desktop - más compacto para no chocar con el logo */}
        {!isTaller && (
          <div 
            className="d-none d-md-flex position-absolute start-0 align-items-center"
            style={{ 
              marginLeft: '0.5rem',
              gap: '0.25rem',
              fontSize: '0.9rem'
            }}
          >
            <Link className="nav-link nav-link-custom text-white" style={{ padding: '0.5rem 0.4rem' }} to='/dashboard'>Inicio</Link>
            <Link className="nav-link nav-link-custom text-white" style={{ padding: '0.5rem 0.4rem' }} to='/proyectos'>Proyectos</Link>
            <Link className="nav-link nav-link-custom text-white" style={{ padding: '0.5rem 0.4rem' }} to='/listado'>Listados</Link>
            <Link className="nav-link nav-link-custom text-white" style={{ padding: '0.5rem 0.4rem' }} to='/reportes'>Dashboard</Link>
            {comprasEnabled
              ? <Link className="nav-link nav-link-custom text-white" style={{ padding: '0.5rem 0.4rem' }} to='/compras'>Compras</Link>
              : <span className="nav-link text-white-50" style={{ padding: '0.5rem 0.4rem' }} title="Módulo en construcción">Compras</span>
            }
            <Link className="nav-link nav-link-custom text-white" style={{ padding: '0.5rem 0.4rem' }} to='/cuentas'>Cuentas</Link>
          </div>
        )}

        {!isTaller && (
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
                    onClick={() => setTimeout(() => navigate('/proyectos'), 180)}
                  >
                    Proyectos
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
                    className='nav-link btn btn-link text-start'
                    data-bs-dismiss="offcanvas"
                    onClick={() => setTimeout(() => navigate('/reportes'), 180)}
                  >
                    Dashboard
                  </button>
                </li>
                <li>
                  {comprasEnabled ? (
                    <button
                      type="button"
                      className="nav-link btn btn-link text-start"
                      data-bs-dismiss="offcanvas"
                      onClick={() => setTimeout(() => navigate('/compras'), 180)}
                    >
                      Compras
                    </button>
                  ) : (
                    <span className="nav-link text-secondary" title="Módulo en construcción">Compras</span>
                  )}
                </li>
                <li>
                  <button
                    type="button"
                    className="nav-link btn btn-link text-start"
                    data-bs-dismiss="offcanvas"
                    onClick={() => setTimeout(() => navigate('/cuentas'), 180)}
                  >
                    Cuentas
                  </button>                    
                </li>
              </ul>
            </div>
          </div>
        )}

      </div>
    </nav>
  );
};

export default Navbar;