import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import API_CONFIG from '../config';
import './Market.css';

const Market = ({ user }) => {
  const navigate = useNavigate();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newOffer, setNewOffer] = useState({
    type: 'BUY',
    currency: 'USD',
    amount: '',
    rate: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadOffers();
    // Actualizar ofertas cada 5 segundos
    const interval = setInterval(loadOffers, 5000);
    return () => clearInterval(interval);
  }, [filter]);

  const loadOffers = async () => {
    try {
      const params = filter !== 'ALL' ? { type: filter } : {};
      const response = await axios.get(`${API_CONFIG.mercado}/offers`, { params });
      setOffers(response.data.offers || []);
    } catch (err) {
      console.error('Error cargando ofertas:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    
    if (!user) {
      alert('Debes iniciar sesión para crear ofertas');
      navigate('/login');
      return;
    }
    
    if (!newOffer.amount || !newOffer.rate) {
      setError('Completa todos los campos');
      return;
    }
    
    try {
      await axios.post(`${API_CONFIG.mercado}/offers/create`, {
        ...newOffer,
        user_id: user.id
      });
      
      setSuccess('¡Oferta publicada con éxito!');
      setShowCreateModal(false);
      setNewOffer({ type: 'BUY', currency: 'USD', amount: '', rate: '' });
      loadOffers();
      
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Error al crear oferta');
    }
  };

  const handleAcceptOffer = async (offerId) => {
    if (!user) {
      alert('Debes iniciar sesión para aceptar ofertas');
      navigate('/login');
      return;
    }
    
    try {
      await axios.post(`${API_CONFIG.transacciones}/trades/initiate`, {
        offer_id: offerId,
        buyer_id: user.id
      });
      
      setSuccess('¡Transacción iniciada! Revisa "Mis Transacciones"');
      setTimeout(() => setSuccess(''), 3000);
      navigate('/trades');
    } catch (err) {
      alert(err.response?.data?.message || 'Error al aceptar oferta');
    }
  };

  return (
    <div className="page-container market-page">
      <div className="market-header">
        <h1>Mercado de Ofertas</h1>
        {user && (
          <button 
            className="btn btn-success"
            onClick={() => setShowCreateModal(true)}
          >
            + Crear Oferta
          </button>
        )}
      </div>
      
      {!user && (
        <div className="alert alert-info">
          Las ofertas se actualizan en tiempo real. 
          <a href="/login" style={{marginLeft: '8px', fontWeight: 'bold'}}>Inicia sesión</a> 
          {' '}para participar.
        </div>
      )}
      
      {success && (
        <div className="alert alert-success">
          {success}
        </div>
      )}
      
      <div className="market-filters">
        <button 
          className={`filter-btn ${filter === 'ALL' ? 'active' : ''}`}
          onClick={() => setFilter('ALL')}
        >
          Todas
        </button>
        <button 
          className={`filter-btn ${filter === 'BUY' ? 'active' : ''}`}
          onClick={() => setFilter('BUY')}
        >
          Compra USD
        </button>
        <button 
          className={`filter-btn ${filter === 'SELL' ? 'active' : ''}`}
          onClick={() => setFilter('SELL')}
        >
          Venta USD
        </button>
      </div>
      
      {loading ? (
        <div className="loading">Cargando ofertas...</div>
      ) : offers.length === 0 ? (
        <div className="no-offers card">
          <p>No hay ofertas disponibles en este momento</p>
          {user && <p>¡Sé el primero en publicar una!</p>}
        </div>
      ) : (
        <div className="offers-grid">
          {offers.map(offer => (
            <div key={offer.id} className="offer-card card">
              <div className="offer-header">
                <span className={`offer-type ${offer.type.toLowerCase()}`}>
                  {offer.type === 'BUY' ? '📈 COMPRA' : '📉 VENDE'}
                </span>
                <span className="offer-currency">{offer.currency}</span>
              </div>
              
              <div className="offer-details">
                <div className="offer-amount">
                  <label>Monto</label>
                  <span>${parseFloat(offer.amount).toFixed(2)}</span>
                </div>
                
                <div className="offer-rate">
                  <label>Tipo de Cambio</label>
                  <span>S/ {parseFloat(offer.rate).toFixed(3)}</span>
                </div>
              </div>
              
              <div className="offer-user">
                <span 
                  className="user-link"
                  onClick={() => navigate(`/profile/${offer.user_id}`)}
                >
                  👤 Ver perfil
                </span>
                <div className="user-reputation">
                  <span className="stars">★★★★☆</span>
                  <span className="rating">4.5</span>
                </div>
              </div>
              
              {user && user.id !== offer.user_id && (
                <button 
                  className="btn btn-primary"
                  onClick={() => handleAcceptOffer(offer.id)}
                >
                  Aceptar Oferta
                </button>
              )}
              
              {user && user.id === offer.user_id && (
                <div className="own-offer-badge">
                  Tu oferta
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content card" onClick={(e) => e.stopPropagation()}>
            <h2>Crear Nueva Oferta</h2>
            <p className="modal-subtitle">
              Tus fondos quedarán bloqueados hasta que se complete la transacción
            </p>
            
            {error && (
              <div className="alert alert-error">
                {error}
              </div>
            )}
            
            <form onSubmit={handleCreateOffer}>
              <div className="form-group">
                <label>Tipo de Operación</label>
                <select 
                  value={newOffer.type}
                  onChange={(e) => setNewOffer({...newOffer, type: e.target.value})}
                >
                  <option value="BUY">Comprar USD (Tengo Soles)</option>
                  <option value="SELL">Vender USD (Tengo Dólares)</option>
                </select>
              </div>
              
              <div className="form-group">
                <label>Moneda</label>
                <select 
                  value={newOffer.currency}
                  onChange={(e) => setNewOffer({...newOffer, currency: e.target.value})}
                >
                  <option value="USD">Dólares (USD)</option>
                </select>
              </div>
              
              <div className="form-group">
                <label>Monto (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="100.00"
                  value={newOffer.amount}
                  onChange={(e) => setNewOffer({...newOffer, amount: e.target.value})}
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Tipo de Cambio (PEN por USD)</label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  placeholder="3.750"
                  value={newOffer.rate}
                  onChange={(e) => setNewOffer({...newOffer, rate: e.target.value})}
                  required
                />
              </div>
              
              {newOffer.amount && newOffer.rate && (
                <div className="offer-preview">
                  <strong>Total: </strong>
                  S/ {(parseFloat(newOffer.amount) * parseFloat(newOffer.rate)).toFixed(2)}
                </div>
              )}
              
              <div className="modal-actions">
                <button 
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="btn btn-success"
                >
                  Publicar Oferta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Market;
