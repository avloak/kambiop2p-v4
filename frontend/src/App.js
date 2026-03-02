import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

// Components
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import Register from './pages/Register';
import Login from './pages/Login';
import Market from './pages/Market';
import MyOffers from './pages/MyOffers';
import Trades from './pages/Trades';
import Profile from './pages/Profile';
import BankAccounts from './pages/BankAccounts';

function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Verificar si hay una sesión guardada
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLogin = (userData) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  return (
    <Router>
      <div className="App">
        <Navbar user={user} onLogout={handleLogout} />
        <Routes>
          <Route path="/" element={<LandingPage user={user} />} />
          <Route 
            path="/register" 
            element={!user ? <Register onRegister={handleLogin} /> : <Navigate to="/market" />} 
          />
          <Route 
            path="/login" 
            element={!user ? <Login onLogin={handleLogin} /> : <Navigate to="/market" />} 
          />
          <Route path="/market" element={<Market user={user} />} />
          <Route 
            path="/my-offers" 
            element={user ? <MyOffers user={user} /> : <Navigate to="/login" />} 
          />
          <Route 
            path="/trades" 
            element={user ? <Trades user={user} /> : <Navigate to="/login" />} 
          />
          <Route 
            path="/profile/:userId" 
            element={<Profile currentUser={user} />} 
          />
          <Route 
            path="/bank-accounts" 
            element={user ? <BankAccounts user={user} /> : <Navigate to="/login" />} 
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
