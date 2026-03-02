import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import API_CONFIG from '../config';
import './Register.css';

const Register = ({ onRegister }) => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    dni: '',
    full_name: '',
    birth_date: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const validateStep1 = () => {
    const { email, password, confirmPassword } = formData;
    
    if (!email || !password || !confirmPassword) {
      setError('Todos los campos son obligatorios');
      return false;
    }
    
    if (!email.includes('@')) {
      setError('Email inválido');
      return false;
    }
    
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      return false;
    }
    
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden');
      return false;
    }
    
    return true;
  };

  const validateStep2 = () => {
    const { dni, full_name, birth_date } = formData;
    
    if (!dni || !full_name || !birth_date) {
      setError('Todos los campos son obligatorios');
      return false;
    }
    
    if (dni.length !== 8) {
      setError('El DNI debe tener 8 dígitos');
      return false;
    }
    
    return true;
  };

  const handleNextStep = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateStep2()) {
      return;
    }
    
    setLoading(true);
    setError('');
    
    try {
      const response = await axios.post(`${API_CONFIG.usuarios}/auth/register`, {
        email: formData.email,
        password: formData.password,
        dni: formData.dni,
        full_name: formData.full_name,
        birth_date: formData.birth_date
      });
      
      if (response.data.user) {
        onRegister(response.data.user);
        navigate('/market');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error al registrarse. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container register-page">
      <div className="register-container">
        <div className="card register-card">
          <h1>Crear Cuenta</h1>
          <p className="subtitle">Únete a KambioP2P y comienza a ahorrar</p>
          
          <div className="steps-indicator">
            <div className={`step-indicator ${step >= 1 ? 'active' : ''}`}>
              <div className="step-circle">1</div>
              <span>Credenciales</span>
            </div>
            <div className="step-line"></div>
            <div className={`step-indicator ${step >= 2 ? 'active' : ''}`}>
              <div className="step-circle">2</div>
              <span>Datos Personales</span>
            </div>
          </div>
          
          {error && (
            <div className="alert alert-error">
              {error}
            </div>
          )}
          
          <form onSubmit={handleSubmit}>
            {step === 1 && (
              <div className="step-content">
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    name="email"
                    placeholder="tu@email.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Contraseña</label>
                  <input
                    type="password"
                    name="password"
                    placeholder="Mínimo 6 caracteres"
                    value={formData.password}
                    onChange={handleChange}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Confirmar Contraseña</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    placeholder="Repite tu contraseña"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                  />
                </div>
                
                <button
                  type="button"
                  className="btn btn-primary btn-large"
                  onClick={handleNextStep}
                >
                  Siguiente
                </button>
              </div>
            )}
            
            {step === 2 && (
              <div className="step-content">
                <div className="form-group">
                  <label>DNI</label>
                  <input
                    type="text"
                    name="dni"
                    placeholder="12345678"
                    maxLength="8"
                    value={formData.dni}
                    onChange={handleChange}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Nombre Completo</label>
                  <input
                    type="text"
                    name="full_name"
                    placeholder="Juan Pérez García"
                    value={formData.full_name}
                    onChange={handleChange}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Fecha de Nacimiento</label>
                  <input
                    type="date"
                    name="birth_date"
                    value={formData.birth_date}
                    onChange={handleChange}
                    required
                  />
                </div>
                
                <div className="button-group">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setStep(1)}
                  >
                    Atrás
                  </button>
                  
                  <button
                    type="submit"
                    className="btn btn-success"
                    disabled={loading}
                  >
                    {loading ? 'Registrando...' : 'Crear Cuenta'}
                  </button>
                </div>
              </div>
            )}
          </form>
          
          <div className="login-link">
            ¿Ya tienes cuenta? <a href="/login">Inicia sesión</a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
