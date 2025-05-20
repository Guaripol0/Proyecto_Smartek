import React from 'react'
import { Link } from 'react-router-dom'

const Navbar = () => {
  return (
    <div>
        <nav className="navbar navbar-expand-md navbar-dark" style={{ backgroundColor: "#4479d9" }}>
            <div className="container-fluid">
                <Link to='/'>
                    <img src='Logo_smartek.png' width='200'></img>
                </Link>
                    <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav" aria-controls="navbarNav" aria-expanded="false" aria-label="Toggle navigation">
                        <span className="navbar-toggler-icon"></span>
                    </button>
                <div className="collapse navbar-collapse" id="navbarNav">
                    <ul className="navbar-nav">
                        <li className="nav-item">
                            <Link className="nav-link" to='/'>Inicio</Link>
                        </li>
                        <li className="nav-item">
                            <Link className="nav-link" to='/ot'>OTs</Link>
                        </li>
                        <li className="nav-item">
                            <Link className="nav-link" to='/equipos'>Home</Link>
                        </li>
                    </ul>
                </div>
            </div>
        </nav>
  </div>
  )
}

export default Navbar