// Dev-server proxy: forwards API and WebSocket calls to the Spring Boot backend.
// Override the backend address with:  set BACKEND_URL=http://localhost:8081  (default http://localhost:8080)
const target = process.env.BACKEND_URL || 'http://localhost:8080';

module.exports = {
  '/api': { target, secure: false, changeOrigin: true },
  '/ws': { target, secure: false, ws: true, changeOrigin: true },
};
