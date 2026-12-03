-- Ejecutar UNA VEZ en phpMyAdmin, base eventia. NO elimina datos.
USE eventia;
ALTER TABLE usuarios
 ADD COLUMN privacidad_aceptada_en DATETIME NULL,
 ADD COLUMN privacidad_version VARCHAR(20) NULL;
CREATE TABLE IF NOT EXISTS intentos_login (
 clave CHAR(64) NOT NULL PRIMARY KEY,
 intentos INT NOT NULL DEFAULT 0,
 actualizado_en DATETIME NOT NULL,
 bloqueado_hasta DATETIME NULL
) ENGINE=InnoDB;
