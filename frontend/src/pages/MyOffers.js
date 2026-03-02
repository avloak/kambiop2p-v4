import React, { useState, useEffect } from 'react';
import axios from 'axios';
import API_CONFIG from '../config';
import './MyOffers.css';

const MyOffers = ({ user }) => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMyOffers();
  }, [user]);

  const loadMyOffers = async () => {
    try {
      const response = await axios.get(`${API_CONFIG.mercado}/offers`, {
        params: { user_id: user.id }
      });
      setOffers(response.data.offers || []);
    } catch (err) {
      console.error('Error cargando ofertas:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteOffer = async (offerId) => {
    if (!window.confirm('¿Estás seguro de eliminar esta oferta?')) {
      return;
    }

    try {
      await axios.delete(`${API_CONFIG.mercado}/offers/${offerId}`);
      setOffers(offers.filter(o => o.id !== offerId));
      alert('Oferta eliminada con éxito');
    } catch (err) {
      alert(err.response?.data?.message || 'Error al eliminar oferta');
    }
  };

  return (
    <div className="page-container my-offers-page">
      <h1>Mis Ofertas Publicadas</h1>
      
      {loading ? (
        <div className="loading">Cargando...</div>
      ) : offers.length === 0 ? (
        <div className="no-offers card">
          <p>No tienes ofertas publicadas</p>
          <a href="/market" className="btn btn-primary">
            Ir al Mercado
          </a>
        </div>
      ) : (
        <div className="offers-list">
          {offers.map(offer => (
            <div key={offer.id} className="offer-item card">
              <div className="offer-info">
                <div className="offer-type-badge">
                  {offer.type === 'BUY' ? '📈 COMPRA' : '📉 VENDE'} {offer.currency}
                </div>
                
                <div className="offer-stats">
                  <div className="stat">
                    <label>Monto</label>
                    <span>${parseFloat(offer.amount).toFixed(2)}</span>
                  </div>
                  <div className="stat">
                    <label>Tipo de Cambio</label>
                    <span>S/ {parseFloat(offer.rate).toFixed(3)}</span>
                  </div>
                  <div className="stat">
                    <label>Total</label>
                    <span>S/ {(parseFloat(offer.amount) * parseFloat(offer.rate)).toFixed(2)}</span>
                  </div>
                  <div className="stat">
                    <label>Estado</label>
                    <span className={`status ${offer.status.toLowerCase()}`}>
                      {offer.status}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="offer-actions">
                <button 
                  className="btn btn-danger"
                  onClick={() => handleDeleteOffer(offer.id)}
                >
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyOffers;
