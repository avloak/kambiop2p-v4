import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import API_CONFIG from '../config';
import './LandingPage.css';

const LandingPage = ({ user }) => {
  const navigate = useNavigate();
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [bankRate, setBankRate] = useState(null);
  const [p2pRate, setP2pRate] = useState(null);
  const [savings, setSavings] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      navigate('/market');
    }
  }, [user, navigate]);

  const calculateSavings = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      alert('Ingresa un monto válido');
      return;
    }

    setLoading(true);
    try {
      // Consultar tasas bancarias y P2P
      const response = await axios.get(`${API_CONFIG.mercado}/market/rates`);
      const { bank_rate, best_p2p_rate } = response.data;
      
      setBankRate(bank_rate);
      setP2pRate(best_p2p_rate);

      const amountNum = parseFloat(amount);
      let savingsAmount = 0;

      if (currency === 'USD') {
        // Comprando dólares
        const bankCost = amountNum * bank_rate.sell_rate;
        const p2pCost = amountNum * best_p2p_rate;
        savingsAmount = bankCost - p2pCost;
      } else {
        // Vendiendo dólares (obteniendo soles)
        const bankReceived = amountNum * bank_rate.buy_rate;
        const p2pReceived = amountNum * best_p2p_rate;
        savingsAmount = p2pReceived - bankReceived;
      }

      setSavings(savingsAmount);
    } catch (error) {
      console.error('Error calculando ahorro:', error);
      alert('Error al calcular el ahorro. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="landing-page">
      <section className="hero">
        <div className="hero-content">
          <h1>Intercambia Dólares y Soles al Mejor Precio</h1>
          <p className="hero-subtitle">
            Plataforma P2P segura para cambio de divisas en Perú
          </p>
          
          <div className="calculator-card card">
            <h2>Calculadora de Ahorro</h2>
            <p>Descubre cuánto ahorras usando KambioP2P</p>
            
            <div className="calculator-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Monto</label>
                  <input
                    type="number"
                    placeholder="Ej: 100"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    min="0"
                    step="0.01"
                  />
                </div>
                
                <div className="form-group">
                  <label>Moneda</label>
                  <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    <option value="USD">Dólares (USD)</option>
                    <option value="PEN">Soles (PEN)</option>
                  </select>
                </div>
              </div>
              
              <button 
                className="btn btn-primary btn-large"
                onClick={calculateSavings}
                disabled={loading}
              >
                {loading ? 'Calculando...' : 'Calcular Ahorro'}
              </button>
              
              {savings !== null && (
                <div className="savings-result">
                  <div className="savings-amount">
                    {savings > 0 ? (
                      <>
                        <span className="savings-label">¡Estás ahorrando!</span>
                        <span className="savings-value">S/ {savings.toFixed(2)}</span>
                        <span className="savings-text">comparado con el banco</span>
                      </>
                    ) : (
                      <>
                        <span className="savings-label">Tasa competitiva</span>
                        <span className="savings-text">Actualmente similar al banco</span>
                      </>
                    )}
                  </div>
                  
                  {bankRate && p2pRate && (
                    <div className="rate-comparison">
                      <div className="rate-item">
                        <span className="rate-label">Banco:</span>
                        <span className="rate-value">
                          S/ {currency === 'USD' ? bankRate.sell_rate.toFixed(3) : bankRate.buy_rate.toFixed(3)}
                        </span>
                      </div>
                      <div className="rate-item">
                        <span className="rate-label">KambioP2P:</span>
                        <span className="rate-value">S/ {p2pRate.toFixed(3)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            <div className="cta-section">
              <button 
                className="btn btn-success btn-large"
                onClick={() => navigate('/register')}
              >
                Comenzar Ahora - Es Gratis
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="container">
          <h2>¿Por qué elegir KambioP2P?</h2>
          
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">🔒</div>
              <h3>Seguro</h3>
              <p>Sistema Escrow que protege tu dinero hasta completar la transacción</p>
            </div>
            
            <div className="feature-card">
              <div className="feature-icon">💰</div>
              <h3>Mejor Precio</h3>
              <p>Tasas de cambio más competitivas que los bancos tradicionales</p>
            </div>
            
            <div className="feature-card">
              <div className="feature-icon">⚡</div>
              <h3>Rápido</h3>
              <p>Transacciones en minutos, sin largas esperas ni trámites</p>
            </div>
            
            <div className="feature-card">
              <div className="feature-icon">🏦</div>
              <h3>Multi-Banco</h3>
              <p>Compatible con BCP, Interbank, BBVA y Scotiabank</p>
            </div>
          </div>
        </div>
      </section>

      <section className="how-it-works">
        <div className="container">
          <h2>¿Cómo funciona?</h2>
          
          <div className="steps">
            <div className="step">
              <div className="step-number">1</div>
              <h3>Regístrate</h3>
              <p>Crea tu cuenta gratis en minutos</p>
            </div>
            
            <div className="step-arrow">→</div>
            
            <div className="step">
              <div className="step-number">2</div>
              <h3>Elige una Oferta</h3>
              <p>Selecciona la mejor tasa del mercado</p>
            </div>
            
            <div className="step-arrow">→</div>
            
            <div className="step">
              <div className="step-number">3</div>
              <h3>Intercambia</h3>
              <p>Realiza la transferencia de forma segura</p>
            </div>
            
            <div className="step-arrow">→</div>
            
            <div className="step">
              <div className="step-number">4</div>
              <h3>Confirma</h3>
              <p>Recibe tu dinero y califica la transacción</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
