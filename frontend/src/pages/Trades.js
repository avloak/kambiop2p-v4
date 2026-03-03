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
                <span className={`trade-status ${trade.escrow_status.toLowerCase()}`}>
                  {trade.escrow_status}
                </span>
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
