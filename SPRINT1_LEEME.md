# Eventia — Sprint 1

## Instalación sin perder datos
1. Respaldar la base de datos eventia en phpMyAdmin.
2. Copiar backend y frontend de este ZIP a la instalación existente.
3. Ejecutar **solo** `database/migracion_sprint1.sql` una vez en phpMyAdmin. **No importar eventia.sql:** contiene DROP DATABASE.
4. Verificar que Apache esté en 8081 y MySQL encendido.
5. Revisar `frontend/src/environments/` y compilar Ionic/Angular con `npm install` y `npm start`.
6. Completar el responsable, correo y procedimiento ARCO en `frontend/src/assets/aviso-privacidad.html` antes de usar datos reales.

## Evidencias sugeridas
- Registro: formulario con campos y validaciones, prueba de contraseña débil y contraseñas diferentes.
- Aviso: pantalla del aviso, casilla obligatoria y registro de fecha/version en la BD.
- Login: usuario recién registrado, rechazo de contraseña errónea y bloqueo por intentos repetidos.
- SQL: mostrar sentencias PDO prepare/execute y prueba de entrada maliciosa sin acceso.

## Notas de seguridad
- El límite de login es 5 fallos por combinación IP+correo en 15 minutos.
- Las consultas de autenticación usan sentencias preparadas.
- Los tokens existentes siguen en localStorage para compatibilidad; en producción migrar a cookies HttpOnly Secure con protección CSRF y HTTPS.
- La restricción de CORS está configurada para puertos locales 4200 y 8100. Ajustar al origen real antes de desplegar.
- Se recomienda auditoría integral y pruebas en un entorno PHP/MySQL real antes de producción.
