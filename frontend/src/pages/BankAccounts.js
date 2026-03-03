import React, { useState, useEffect } from 'react';
import axios from 'axios';
import API_CONFIG from '../config';
import './BankAccounts.css';

const BankAccounts = ({ user }) => {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newAccount, setNewAccount] = useState({
    bank_name: 'BCP',
    account_number: '',
    currency_type: 'PEN',
    available_funds: ''
  });
  const [error, setError] = useState('');

  const BANKS = ['BCP', 'Interbank', 'BBVA', 'Scotiabank'];

  useEffect(() => {
    loadAccounts();
  }, [user]);

  const loadAccounts = async () => {
    if (!user) return;
    try {
      const response = await axios.get(`${API_CONFIG.transacciones}/trades/bank-accounts`, {
        params: { user_id: user.id }
      });
      setAccounts(response.data.accounts || []);
    } catch (err) {
      console.error('Error cargando cuentas:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddAccount = async (e) => {
    e.preventDefault();
    setError('');

    if (!newAccount.account_number || newAccount.account_number.length < 10) {
      setError('Número de cuenta inválido');
      return;
    }

    if (newAccount.available_funds === '' || Number(newAccount.available_funds) < 0) {
      setError('Ingresa los fondos declarados de la cuenta');
      return;
    }

    try {
      await axios.post(`${API_CONFIG.transacciones}/trades/bank-accounts`, {
        user_id: user.id,
        ...newAccount
      });
      
      setShowAddModal(false);
      setNewAccount({ bank_name: 'BCP', account_number: '', currency_type: 'PEN', available_funds: '' });
      loadAccounts();
      alert('Cuenta bancaria agregada con éxito');
    } catch (err) {
      setError(err.response?.data?.message || 'Error al agregar cuenta');
    }
  };

  const handleDeleteAccount = async (accountId) => {
    if (!window.confirm('¿Estás seguro de eliminar esta cuenta?')) {
      return;
    }

    try {
      await axios.delete(`${API_CONFIG.transacciones}/trades/bank-accounts/${accountId}`);
      setAccounts(accounts.filter(a => a.id !== accountId));
      alert('Cuenta eliminada con éxito');
    } catch (err) {
      alert(err.response?.data?.message || 'Error al eliminar cuenta');
    }
  };

  return (
    <div className="page-container bank-accounts-page">
      <div className="page-header">
        <h1>Cuentas Bancarias</h1>
        <button 
          className="btn btn-primary"
          onClick={() => setShowAddModal(true)}
        >
          + Agregar Cuenta
        </button>
      </div>
      
      <div className="alert alert-info">
        Vincula tus cuentas bancarias para facilitar retiros y habilitar el modo custodia
        cuando la contraparte no tenga wallet. Soportamos BCP, Interbank, BBVA y Scotiabank.
      </div>
      
      {loading ? (
        <div className="loading">Cargando...</div>
      ) : accounts.length === 0 ? (
        <div className="no-accounts card">
          <p>No tienes cuentas bancarias vinculadas</p>
          <p>Agrega una cuenta para poder retirar fondos</p>
        </div>
      ) : (
        <div className="accounts-grid">
          {accounts.map(account => (
            <div key={account.id} className="account-card card">
              <div className="account-header">
                <div className="bank-logo">
                  🏦 {account.bank_name}
                </div>
                <button 
                  className="btn-icon"
                  onClick={() => handleDeleteAccount(account.id)}
                  title="Eliminar cuenta"
                >
                  🗑️
                </button>
              </div>
              
              <div className="account-details">
                <div className="account-number">
                  {(account.account_number || '').replace(/(.{4})/g, '$1 ').trim()}
                </div>
                <div className="account-currency">
                  Moneda: <strong>{account.currency_type}</strong>
                </div>
                <div className="account-funds">
                  Fondos declarados: <strong>
                    {account.currency_type === 'USD' ? '$' : 'S/'}
                    {parseFloat(account.available_funds || 0).toFixed(2)}
                  </strong>
                </div>
              </div>
              
              <div className="account-status">
                <span className="status-badge verified">
                  ✓ Verificada
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content card" onClick={(e) => e.stopPropagation()}>
            <h2>Agregar Cuenta Bancaria</h2>
            <p className="modal-subtitle">
              Vincula una cuenta para recibir transferencias y validar los fondos disponibles
            </p>
            
            {error && (
              <div className="alert alert-error">
                {error}
              </div>
            )}
            
            <form onSubmit={handleAddAccount}>
              <div className="form-group">
                <label>Banco</label>
                <select 
                  value={newAccount.bank_name}
                  onChange={(e) => setNewAccount({...newAccount, bank_name: e.target.value})}
                >
                  {BANKS.map(bank => (
                    <option key={bank} value={bank}>{bank}</option>
                  ))}
                </select>
              </div>
              
              <div className="form-group">
                <label>Número de Cuenta</label>
                <input
                  type="text"
                  placeholder="1234567890123456"
                  value={newAccount.account_number}
                  onChange={(e) => setNewAccount({...newAccount, account_number: e.target.value})}
                  maxLength="20"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Tipo de Moneda</label>
                <select 
                  value={newAccount.currency_type}
                  onChange={(e) => setNewAccount({...newAccount, currency_type: e.target.value})}
                >
                  <option value="PEN">Soles (PEN)</option>
                  <option value="USD">Dólares (USD)</option>
                </select>
              </div>

              <div className="form-group">
                <label>Fondos disponibles</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="5000"
                  value={newAccount.available_funds}
                  onChange={(e) => setNewAccount({...newAccount, available_funds: e.target.value})}
                  required
                />
                <small className="input-hint">
                  Declaramos este monto para validar transferencias bajo custodia.
                </small>
              </div>
              
              <div className="modal-actions">
                <button 
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="btn btn-success"
                >
                  Agregar Cuenta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BankAccounts;
