import { defineConfig } from 'cypress';

// Pruebas extremo a extremo: requieren la API (XAMPP) y la app (npm start) encendidas.
export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:4200',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: 'cypress/support/e2e.ts',
    viewportWidth: 390,
    viewportHeight: 844,
    video: false,
  },
  env: {
    apiUrl: 'http://localhost:8081/eventia/backend/index.php/api/v1',
    email: 'demo@eventia.com',
    password: 'demo1234',
  },
});
