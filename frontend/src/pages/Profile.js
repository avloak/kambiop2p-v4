import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import API_CONFIG from '../config';
import './Profile.css';

const Profile = ({ currentUser }) => {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [wallet, setWallet] = useState(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');

  useEffect(() => {
    loadProfile();
    loadWallet();
  }, [userId]);

  const loadProfile = async () => {
    try {
      const response = await axios.get(`${API_CONFIG.usuarios}/user/profile/${userId}`);
      setProfile(response.data);
    } catch (err) {
      console.error('Error cargando perfil:', err);
      alert('Error al cargar perfil');
    } finally {
      setLoading(false);
    }
  };

  const loadWallet = async () => {
    setWalletLoading(true);
    try {
      const response = await axios.get(`${API_CONFIG.usuarios}/wallets/${userId}`);
      setWallet(response.data.wallet);
    } catch (err) {
      console.error('Error cargando wallet:', err);
      setWallet(null);
    } finally {
      setWalletLoading(false);
    }
  };

  const handleActivateWallet = async () => {
    try {
      await axios.post(`${API_CONFIG.usuarios}/wallets/activate`, {
        user_id: userId,
        currency: wallet?.currency || 'USD'
      });
      alert('Wallet activada con éxito');
      loadWallet();
    } catch (err) {
      alert(err.response?.data?.message || 'No se pudo activar la wallet');
    }
  };

  const handleDepositFunds = async (e) => {
    e.preventDefault();
    if (!depositAmount || Number(depositAmount) <= 0) {
      alert('Ingresa un monto válido');
      return;
    }

    try {
      await axios.post(`${API_CONFIG.usuarios}/wallets/deposit`, {
        user_id: userId,
        amount: Number(depositAmount)
      });
      alert('Depósito exitoso');
      setShowDepositModal(false);
      setDepositAmount('');
      loadWallet();
    } catch (err) {
      alert(err.response?.data?.message || 'No se pudo cargar el saldo');
    }
  };

  const handleRateUser = async (e) => {
    e.preventDefault();

    try {
      await axios.patch(`${API_CONFIG.usuarios}/user/reputation`, {
        user_id: userId,
        rating: rating,
        comment: comment
      });
      alert('Calificación enviada con éxito');
      setShowRatingModal(false);
      loadProfile();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al enviar calificación');
    }
  };

  if (loading) {
    return <div className="page-container"><div className="loading">Cargando perfil...</div></div>;
  }

  if (!profile) {
    return <div className="page-container"><div className="alert alert-error">Perfil no encontrado</div></div>;
  }

  const renderStars = (score) => {
    const fullStars = Math.floor(score);
    const hasHalfStar = score % 1 >= 0.5;
    let stars = '';
    
    for (let i = 0; i < fullStars; i++) {
      stars += '★';
    }
    if (hasHalfStar) {
      stars += '☆';
    }
    while (stars.length < 5) {
      stars += '☆';
    }
    
    return stars;
  };

  return (
    <div className="page-container profile-page">
      <div className="profile-container">
        <div className="profile-card card">
          <div className="profile-avatar">
            <div className="avatar-circle">
              {profile.profile?.full_name?.charAt(0) || '?'}
            </div>
          </div>
          
          <div className="profile-info">
            <h1>{profile.profile?.full_name || 'Usuario'}</h1>
            <p className="profile-email">{profile.user?.email}</p>
            
            <div className="reputation-section">
              <div className="reputation-score">
                <span className="stars">
                  {renderStars(profile.reputation?.score_avg || 0)}
                </span>
                <span className="score-number">
                  {(profile.reputation?.score_avg || 0).toFixed(1)}
                </span>
              </div>
              <p className="total-trades">
                {profile.reputation?.total_trades || 0} transacciones completadas
              </p>
            </div>
            
            <div className="profile-stats">
              <div className="stat-item">
                <label>Miembro desde</label>
                <span>{new Date(profile.user?.created_at || Date.now()).toLocaleDateString()}</span>
              </div>
              <div className="stat-item">
                <label>Estado</label>
                <span className={`status ${profile.user?.status?.toLowerCase()}`}>
                  {profile.user?.status || 'ACTIVE'}
                </span>
              </div>
            </div>
            
            {currentUser && currentUser.id !== userId && (
              <button 
                className="btn btn-primary"
                onClick={() => setShowRatingModal(true)}
              >
                Calificar Usuario
              </button>
            )}
          </div>
        </div>
        
        {profile.user?.status === 'VERIFIED' && (
          <div className="alert alert-success">
            ✓ Usuario verificado
          </div>
        )}

        <div className="wallet-card card">
          <div className="wallet-header">
            <div>
              <h2>Wallet Kambio</h2>
              <p>Habilita liquidaciones instantáneas entre usuarios</p>
            </div>
            <span className={`wallet-status ${wallet?.is_active ? 'active' : 'inactive'}`}>
              {wallet?.is_active ? 'ACTIVA' : 'INACTIVA'}
            </span>
          </div>

          {walletLoading ? (
            <div className="loading">Cargando wallet...</div>
          ) : wallet ? (
            <>
              <div className="wallet-balance">
                <label>Saldo disponible</label>
                <span>
                  ${parseFloat(wallet.balance || 0).toFixed(2)} {wallet.currency || 'USD'}
                </span>
              </div>

              <div className="wallet-actions">
                {currentUser?.id === userId && !wallet.is_active && (
                  <button className="btn btn-success" onClick={handleActivateWallet}>
                    Activar wallet
                  </button>
                )}

                {currentUser?.id === userId && wallet.is_active && (
                  <>
                    <button 
                      className="btn btn-primary"
                      onClick={() => setShowDepositModal(true)}
                    >
                      Depositar fondos
                    </button>
                    <small className="wallet-hint">
                      Usa fondos disponibles para publicar ofertas y liquidar al instante.
                    </small>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="alert alert-error">
              No encontramos la wallet del usuario.
            </div>
          )}
        </div>
      </div>
      
      {showRatingModal && (
        <div className="modal-overlay" onClick={() => setShowRatingModal(false)}>
          <div className="modal-content card" onClick={(e) => e.stopPropagation()}>
            <h2>Calificar Usuario</h2>
            <p className="modal-subtitle">
              Comparte tu experiencia con {profile.profile?.full_name}
            </p>
            
            <form onSubmit={handleRateUser}>
              <div className="form-group">
                <label>Calificación</label>
                <div className="rating-input">
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      type="button"
                      className={`star-btn ${star <= rating ? 'active' : ''}`}
                      onClick={() => setRating(star)}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <p className="rating-text">
                  {rating === 1 && 'Muy mala'}
                  {rating === 2 && 'Mala'}
                  {rating === 3 && 'Regular'}
                  {rating === 4 && 'Buena'}
                  {rating === 5 && 'Excelente'}
                </p>
              </div>
              
              <div className="form-group">
                <label>Comentario (opcional)</label>
                <textarea
                  rows="4"
                  placeholder="Describe tu experiencia..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                ></textarea>
              </div>
              
              <div className="modal-actions">
                <button 
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowRatingModal(false)}
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="btn btn-success"
                >
                  Enviar Calificación
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDepositModal && (
        <div className="modal-overlay" onClick={() => setShowDepositModal(false)}>
          <div className="modal-content card" onClick={(e) => e.stopPropagation()}>
            <h2>Depositar a tu wallet</h2>
            <form onSubmit={handleDepositFunds}>
              <div className="form-group">
                <label>Monto</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  required
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowDepositModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-success">
                  Depositar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
