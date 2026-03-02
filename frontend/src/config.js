// Configuración de las APIs backend
const API_CONFIG = {
  usuarios: process.env.REACT_APP_API_USUARIOS || 'https://API_USUARIOS.execute-api.us-east-1.amazonaws.com/dev',
  mercado: process.env.REACT_APP_API_MERCADO || 'https://API_MERCADO.execute-api.us-east-1.amazonaws.com/dev',
  transacciones: process.env.REACT_APP_API_TRANSACCIONES || 'https://API_TRANSACCIONES.execute-api.us-east-1.amazonaws.com/dev',
  disputas: process.env.REACT_APP_API_DISPUTAS || 'https://API_DISPUTAS.execute-api.us-east-1.amazonaws.com/dev'
};

export default API_CONFIG;
