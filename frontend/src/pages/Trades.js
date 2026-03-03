import React, { useState, useEffect } from 'react';
import axios from 'axios';
import API_CONFIG from '../config';
import './Trades.css';

const Trades = ({ user }) => {
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrade, setSelectedTrade] = useState(null);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [ratingDrafts, setRatingDrafts] = useState({});

  useEffect(() => {
    loadTrades();
    // Actualizar cada 10 segundos
    const interval = setInterval(loadTrades, 10000);
    return () => clearInterval(interval);
  }, [user]);

  const loadTrades = async () => {
    try {
      const response = await axios.get(`${API_CONFIG.transacciones}/trades`, {
        params: { user_id: user.id }
      });
      setTrades(response.data.trades || []);
    } catch (err) {
      console.error('Error cargando transacciones:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDeposit = async (tradeId) => {
    try {
      await axios.post(`${API_CONFIG.transacciones}/trades/${tradeId}/confirm-deposit`, {
        user_id: user.id
      });
      alert('Depósito confirmado. La contraparte será notificada.');
      loadTrades();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al confirmar depósito');
    }
  };

  const handleReleaseFunds = async (tradeId) => {
    if (!window.confirm('¿Confirmas que recibiste los fondos?')) {
      return;
    }

    try {
      await axios.post(`${API_CONFIG.transacciones}/trades/${tradeId}/release-funds`, {
        user_id: user.id
      });
      alert('Fondos liberados. ¡Transacción completada!');
      loadTrades();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al liberar fondos');
    }
  };

  const handleOpenDispute = async (trade) => {
    setSelectedTrade(trade);
    setShowDisputeModal(true);
  };

  const submitDispute = async (e) => {
    e.preventDefault();

    try {
      await axios.post(`${API_CONFIG.disputas}/disputes/open`, {
        trade_id: selectedTrade.id,
        reporter_id: user.id,
        reason: disputeReason
      });
      alert('Disputa reportada. Un agente revisará el caso.');
      setShowDisputeModal(false);
      setDisputeReason('');
      loadTrades();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al reportar disputa');
    }
  };

  const canReportDispute = (trade) => {
    const createdAt = new Date(trade.created_at);
    const now = new Date();
    const diffMinutes = (now - createdAt) / (1000 * 60);
    return diffMinutes > 15 && trade.escrow_status !== 'COMPLETED';
  };

  const getRatingDraft = (tradeId) => ({
    rating: 5,
    comment: '',
    ...ratingDrafts[tradeId]
  });

  const updateRatingDraft = (tradeId, updates) => {
    setRatingDrafts(prev => {
      const previousDraft = prev[tradeId] || { rating: 5, comment: '' };
      return {
        ...prev,
        [tradeId]: {
          ...previousDraft,
          ...updates
        }
      };
    });
  };

  const handleSubmitRating = async (tradeId) => {
    const draft = getRatingDraft(tradeId);
    try {
      await axios.post(`${API_CONFIG.transacciones}/trades/${tradeId}/rate`, {
        rater_id: user.id,
        rating: draft.rating,
        comment: draft.comment
      });
      alert('¡Gracias! Tu calificación fue registrada.');
      loadTrades();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar calificación');
    }
  };

  const renderRatingSection = (trade) => {
    if (trade.escrow_status !== 'COMPLETED') {
      return null;
    }

    const isBuyer = trade.buyer_id === user.id;
    const myRating = isBuyer ? trade.buyer_rating_value : trade.seller_rating_value;
    const theirRating = isBuyer ? trade.seller_rating_value : trade.buyer_rating_value;
    const counterpartLabel = isBuyer ? 'vendedor' : 'comprador';

    if (myRating) {
      return (
        <div className="rating-section">
          <div className="rating-summary alert alert-success">
            Calificaste al {counterpartLabel} con {myRating} ⭐
          </div>
          {theirRating && (
            <div className="rating-summary alert alert-info">
              Tu contraparte te calificó con {theirRating} ⭐
            </div>
          )}
        </div>
      );
    }

    const draft = getRatingDraft(trade.id);

    return (
      <div className="rating-section">
        <h4>Califica al {counterpartLabel}</h4>
        <div className="rating-stars">
          {[1, 2, 3, 4, 5].map(star => (
            <button
              key={star}
              type="button"
              className={star <= draft.rating ? 'active' : ''}
              onClick={() => updateRatingDraft(trade.id, { rating: star })}
            >
              ★
            </button>
          ))}
        </div>
        <textarea
          rows="3"
          placeholder="Comentario opcional"
          value={draft.comment}
          onChange={(e) => updateRatingDraft(trade.id, { comment: e.target.value })}
        ></textarea>
        <button
          className="btn btn-primary"
          onClick={() => handleSubmitRating(trade.id)}
        >
          Enviar calificación
        </button>
        {theirRating && (
          <small className="rating-hint">
            Tu contraparte ya te calificó con {theirRating} ⭐
          </small>
        )}
      </div>
    );
  };

  return (
    <div className="page-container trades-page">
      <h1>Mis Transacciones</h1>
      
      {loading ? (
        <div className="loading">Cargando...</div>
      ) : trades.length === 0 ? (
        <div className="no-trades card">
          <p>No tienes transacciones activas</p>
          <a href="/market" className="btn btn-primary">
            Buscar Ofertas
          </a>
        </div>
      ) : (
        <div className="trades-list">
          {trades.map(trade => (
            <div key={trade.id} className="trade-card card">
              <div className="trade-header">
                <h3>Transacción #{trade.id.substring(0, 8)}</h3>
                <div className="trade-header-meta">
                  <span className={`settlement-mode ${trade.settlement_mode?.toLowerCase() || 'escrow'}`}>
                    {trade.settlement_mode === 'WALLET' ? 'Wallet interno' : 'Fondos en custodia'}
                  </span>
                  <span className={`trade-status ${trade.escrow_status.toLowerCase()}`}>
                    {trade.escrow_status}
                  </span>
                </div>
              </div>
              
              <div className="trade-details">
                <div className="detail-item">
                  <label>Monto</label>
                  <span>${parseFloat(trade.amount_fiat).toFixed(2)}</span>
                </div>
                <div className="detail-item">
                  <label>Tipo de Cambio</label>
                  <span>S/ {parseFloat(trade.rate).toFixed(3)}</span>
                </div>
                <div className="detail-item">
                  <label>Total</label>
                  <span>S/ {(parseFloat(trade.amount_fiat) * parseFloat(trade.rate)).toFixed(2)}</span>
                </div>
                <div className="detail-item">
                  <label>Fecha</label>
                  <span>{new Date(trade.created_at).toLocaleString()}</span>
                </div>
              </div>
              
              <div className="trade-parties">
                <div>
                  <strong>Comprador:</strong> {trade.buyer_id === user.id ? 'Tú' : `Usuario ${trade.buyer_id}`}
                </div>
                <div>
                  <strong>Vendedor:</strong> {trade.seller_id === user.id ? 'Tú' : `Usuario ${trade.seller_id}`}
                </div>
              </div>

              {trade.escrow_status === 'PENDING' && trade.seller_id === user.id && (
                <div className="alert alert-warning">
                  ✅ Tu oferta fue aceptada. Espera la confirmación del depósito para poder liberar los fondos manualmente.
                </div>
              )}

              {trade.settlement_mode === 'WALLET' && (
                <div className="alert alert-success">
                  🔐 Liquidación automática: los fondos se movieron entre wallets apenas se aceptó la oferta.
                </div>
              )}
              
              {trade.escrow_status === 'PENDING' && trade.buyer_id === user.id && (
                <div className="trade-actions">
                  <button 
                    className="btn btn-success"
                    onClick={() => handleConfirmDeposit(trade.id)}
                  >
                    Confirmar que Envié el Dinero
                  </button>
                </div>
              )}
              
              {trade.escrow_status === 'FUNDS_IN_CUSTODY' && trade.seller_id === user.id && (
                <div className="trade-actions">
                  <div className="alert alert-info">
                    Los fondos están en custodia. Confirma cuando recibas el pago.
                  </div>
                  <button 
                    className="btn btn-success"
                    onClick={() => handleReleaseFunds(trade.id)}
                  >
                    Confirmar Recepción y Liberar Fondos
                  </button>
                </div>
              )}
              
              {canReportDispute(trade) && (
                <div className="trade-actions">
                  <button 
                    className="btn btn-danger"
                    onClick={() => handleOpenDispute(trade)}
                  >
                    ⚠️ Reportar Incidencia
                  </button>
                </div>
              )}
              
              {trade.escrow_status === 'COMPLETED' && (
                <div className="alert alert-success">
                  ✅ Transacción completada con éxito
                </div>
              )}

              {renderRatingSection(trade)}
            </div>
          ))}
        </div>
      )}
      
      {showDisputeModal && (
        <div className="modal-overlay" onClick={() => setShowDisputeModal(false)}>
          <div className="modal-content card" onClick={(e) => e.stopPropagation()}>
            <h2>Reportar Incidencia</h2>
            <p className="modal-subtitle">
              Un agente de soporte revisará tu caso
            </p>
            
            <form onSubmit={submitDispute}>
              <div className="form-group">
                <label>Describe el problema</label>
                <textarea
                  rows="5"
                  placeholder="Explica qué sucedió..."
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  required
                ></textarea>
              </div>
              
              <div className="modal-actions">
                <button 
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowDisputeModal(false)}
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="btn btn-danger"
                >
                  Enviar Reporte
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Trades;
