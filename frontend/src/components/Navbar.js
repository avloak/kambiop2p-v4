import React from 'react';
import { Link } from 'react-router-dom';
import './Navbar.css';

const Navbar = ({ user, onLogout }) => {
  return (
    <nav className="navbar">
      <div className="nav-container">
        <Link to="/" className="nav-logo">
          💱 KambioP2P
        </Link>
        
        <div className="nav-menu">
          <Link to="/market" className="nav-link">Mercado</Link>
          
          {user ? (
            <>
              <Link to="/my-offers" className="nav-link">Mis Ofertas</Link>
              <Link to="/trades" className="nav-link">Transacciones</Link>
              <Link to="/bank-accounts" className="nav-link">Cuentas</Link>
              <Link to={`/profile/${user.id}`} className="nav-link">Perfil</Link>
              <button onClick={onLogout} className="btn btn-secondary nav-btn">
                Salir
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary nav-btn">
                Iniciar Sesión
              </Link>
              <Link to="/register" className="btn btn-primary nav-btn">
                Registrarse
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
