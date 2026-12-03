// Configuración de DESARROLLO (ng serve / ionic serve).
export const environment = {
  production: false,
  // API PHP (XAMPP en el puerto 8081). La versión va en la ruta: /api/v1
  apiUrl: 'http://localhost:8081/eventia/backend/index.php/api/v1',
  // Clave de Geoapify (gratis, sin tarjeta: myprojects.geoapify.com). Se usa para el autocompletado
  // de lugares y los mosaicos del mapa. Vacío = el mapa de OpenStreetMap funciona igual, pero sin sugerencias.
  // OpenWeather, Brevo, Firebase y Cloudinary NO van aquí: sus claves viven en backend/.env.
  geoapifyApiKey: 'b36c917806644b098e9545f77e4b9c89',
};
