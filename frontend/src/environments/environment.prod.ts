// Configuración de PRODUCCIÓN (ng build). Se usa también para el APK de Android.
// - En el celular "localhost" no es tu PC: usa la IP de tu compu (ej. http://192.168.1.70:8081/...)
//   o, en el emulador de Android, http://10.0.2.2:8081/...
// - Al desplegar en AWS, cambia por el dominio con HTTPS (ej. https://api.eventia.mx/api/v1).
export const environment = {
  production: true,
  apiUrl: 'http://192.168.100.14:8081/eventia/backend/index.php/api/v1',
  // Misma clave de Geoapify que environment.ts
  geoapifyApiKey: 'b36c917806644b098e9545f77e4b9c89',
};
