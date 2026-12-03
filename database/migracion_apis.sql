-- =====================================================
-- Eventia: APIs de terceros y servicios en la nube
-- (Geoapify + OpenStreetMap, OpenWeather, Brevo, Firebase Cloud Messaging y Cloudinary)
-- Ejecutar UNA SOLA VEZ en phpMyAdmin (base eventia), DESPUÉS de migracion_directorio.sql.
-- No borra datos. Si instalas desde cero con eventia.sql NO necesitas este archivo.
-- =====================================================
SET NAMES utf8mb4;
USE eventia;

-- Id del lugar elegido en Geoapify (autocompletado de lugares)
ALTER TABLE eventos
  ADD COLUMN place_id VARCHAR(300) NULL AFTER lng,
  MODIFY imagen_clave VARCHAR(255) NULL;

-- Logo del proveedor (Cloudinary) e id del lugar en Geoapify
ALTER TABLE perfiles_proveedor
  ADD COLUMN place_id   VARCHAR(300) NULL AFTER lng,
  ADD COLUMN logo_clave VARCHAR(255) NULL AFTER foto_clave,
  MODIFY foto_clave VARCHAR(255) NULL;

ALTER TABLE fotos_proveedor
  MODIFY clave VARCHAR(255) NOT NULL;
