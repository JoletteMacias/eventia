-- =====================================================
-- Eventia: migración Sprint 1 -> v1.0.0
-- Ejecutar UNA SOLA VEZ en phpMyAdmin (base eventia), DESPUÉS de migracion_sprint1.sql.
-- No borra eventos, invitados ni gastos. Respalda la base antes de ejecutarla.
-- Compatible con MariaDB (XAMPP) y MySQL 8.
-- =====================================================
USE eventia;

-- 1) Sesiones con JWT: se guarda el jti en lugar del token.
--    Las sesiones anteriores se cierran (hay que volver a iniciar sesión).
DELETE FROM sesiones;
ALTER TABLE sesiones
  DROP COLUMN token,
  ADD COLUMN jti CHAR(32) NOT NULL AFTER usuario_id,
  ADD COLUMN ip VARCHAR(45) NULL AFTER jti,
  ADD UNIQUE KEY uq_sesion_jti (jti);

-- 2) Ubicación (Google Maps) e imagen de la invitación (Amazon S3)
ALTER TABLE eventos
  ADD COLUMN lat DECIMAL(10,7) NULL AFTER lugar,
  ADD COLUMN lng DECIMAL(10,7) NULL AFTER lat,
  ADD COLUMN imagen_clave VARCHAR(120) NULL AFTER lng;

ALTER TABLE proveedores
  ADD COLUMN direccion VARCHAR(200) NULL AFTER email,
  ADD COLUMN lat DECIMAL(10,7) NULL AFTER direccion,
  ADD COLUMN lng DECIMAL(10,7) NULL AFTER lat;

-- 3) Comprobantes de pago
ALTER TABLE gastos
  ADD COLUMN comprobante_clave VARCHAR(120) NULL AFTER pagado,
  ADD COLUMN comprobante_tipo VARCHAR(50) NULL AFTER comprobante_clave;

-- 4) Invitaciones con vigencia y control de envío (correo / SMS)
ALTER TABLE invitados
  ADD COLUMN token_expira_en DATETIME NULL AFTER token,
  ADD COLUMN enviado_en DATETIME NULL AFTER token_expira_en,
  ADD COLUMN enviado_por VARCHAR(10) NULL AFTER enviado_en,
  ADD COLUMN recordatorio_en DATETIME NULL AFTER enviado_por;

UPDATE invitados i JOIN eventos e ON e.id = i.evento_id
   SET i.token_expira_en = CONCAT(DATE_ADD(e.fecha, INTERVAL 1 DAY), ' 23:59:59');

-- Los tokens de prueba MD5('inv-1') eran predecibles: se regeneran
UPDATE invitados SET token = MD5(CONCAT(UUID(), RAND(), id))
 WHERE token IN (MD5('inv-1'), MD5('inv-2'), MD5('inv-3'));

-- 5) Nuevos tipos de notificación
ALTER TABLE notificaciones
  MODIFY tipo ENUM('rsvp','tarea','presupuesto','pago','conflicto','evento','sistema') NOT NULL DEFAULT 'sistema';

-- 6) Dispositivos para notificaciones push (Firebase Cloud Messaging)
CREATE TABLE IF NOT EXISTS dispositivos (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id     INT NOT NULL,
  token          VARCHAR(255) NOT NULL UNIQUE,
  plataforma     ENUM('android','ios','web') NOT NULL DEFAULT 'android',
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;
