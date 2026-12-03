-- =====================================================
-- Eventia: directorio de proveedores (perfiles, cotizaciones, reseñas y plan de $250)
-- Ejecutar UNA SOLA VEZ en phpMyAdmin (base eventia), DESPUÉS de migracion_v1.sql.
-- No borra datos. Si instalas desde cero con eventia.sql NO necesitas este archivo.
-- =====================================================
SET NAMES utf8mb4;
USE eventia;

-- Tipo de cuenta: organizador (planea eventos) o proveedor (ofrece servicios y paga el plan)
ALTER TABLE usuarios
  ADD COLUMN rol ENUM('organizador','proveedor') NOT NULL DEFAULT 'organizador' AFTER tipo_cuenta;

-- Proveedores de un evento que vienen del directorio
ALTER TABLE proveedores
  ADD COLUMN perfil_id INT NULL AFTER evento_id;

ALTER TABLE notificaciones
  MODIFY tipo ENUM('rsvp','tarea','presupuesto','pago','conflicto','evento','solicitud','plan','sistema') NOT NULL DEFAULT 'sistema';

-- -----------------------------------------------------
-- Perfil público del proveedor en el directorio
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS perfiles_proveedor (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id      INT NOT NULL UNIQUE,
  nombre_negocio  VARCHAR(150) NOT NULL,
  categoria       VARCHAR(30)  NOT NULL,
  descripcion     TEXT NULL,
  telefono        VARCHAR(20)  NULL,
  whatsapp        VARCHAR(20)  NULL,
  email           VARCHAR(150) NULL,
  sitio_web       VARCHAR(200) NULL,
  direccion       VARCHAR(200) NULL,
  lat             DECIMAL(10,7) NULL,
  lng             DECIMAL(10,7) NULL,
  precio_desde    DECIMAL(12,2) NULL,
  precio_hasta    DECIMAL(12,2) NULL,
  foto_clave      VARCHAR(120) NULL,
  publicado       TINYINT(1) NOT NULL DEFAULT 0,
  destacado_hasta DATETIME NULL,
  creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_perfil_busqueda (publicado, categoria),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Servicios y precios del proveedor
CREATE TABLE IF NOT EXISTS servicios_proveedor (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  perfil_id   INT NOT NULL,
  nombre      VARCHAR(120) NOT NULL,
  descripcion VARCHAR(500) NULL,
  precio      DECIMAL(12,2) NOT NULL DEFAULT 0,
  unidad      ENUM('evento','persona','hora','pieza') NOT NULL DEFAULT 'evento',
  creado_en   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (perfil_id) REFERENCES perfiles_proveedor(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Galería de fotos de trabajos (Amazon S3 o carpeta local)
CREATE TABLE IF NOT EXISTS fotos_proveedor (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  perfil_id INT NOT NULL,
  clave     VARCHAR(120) NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (perfil_id) REFERENCES perfiles_proveedor(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Reseñas: solo un organizador que ya pidió cotización puede calificar (una por proveedor)
CREATE TABLE IF NOT EXISTS resenas (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  perfil_id    INT NOT NULL,
  usuario_id   INT NOT NULL,
  calificacion TINYINT NOT NULL,
  comentario   VARCHAR(500) NULL,
  creado_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_resena (perfil_id, usuario_id),
  FOREIGN KEY (perfil_id)  REFERENCES perfiles_proveedor(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Solicitudes de cotización (organizador -> proveedor)
CREATE TABLE IF NOT EXISTS solicitudes (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  perfil_id         INT NOT NULL,
  organizador_id    INT NOT NULL,
  evento_id         INT NULL,
  mensaje           VARCHAR(1000) NOT NULL,
  fecha_evento      DATE NULL,
  invitados_aprox   INT NULL,
  presupuesto_aprox DECIMAL(12,2) NULL,
  estado            ENUM('enviada','respondida','aceptada','rechazada','cancelada') NOT NULL DEFAULT 'enviada',
  respuesta         VARCHAR(1000) NULL,
  monto_cotizado    DECIMAL(12,2) NULL,
  respondido_en     DATETIME NULL,
  creado_en         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sol_perfil (perfil_id, creado_en),
  FOREIGN KEY (perfil_id)      REFERENCES perfiles_proveedor(id) ON DELETE CASCADE,
  FOREIGN KEY (organizador_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (evento_id)      REFERENCES eventos(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Visitas al perfil (una por organizador por día) para el panel del proveedor
CREATE TABLE IF NOT EXISTS visitas_perfil (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  perfil_id    INT NOT NULL,
  visitante_id INT NOT NULL,
  fecha        DATE NOT NULL,
  UNIQUE KEY uq_visita (perfil_id, visitante_id, fecha),
  FOREIGN KEY (perfil_id) REFERENCES perfiles_proveedor(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Pagos del plan mensual ($250 MXN) que hace destacado al proveedor
CREATE TABLE IF NOT EXISTS pagos (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id     INT NOT NULL,
  perfil_id      INT NOT NULL,
  monto          DECIMAL(10,2) NOT NULL,
  moneda         CHAR(3) NOT NULL DEFAULT 'MXN',
  metodo         ENUM('simulado','stripe') NOT NULL,
  referencia     VARCHAR(255) NULL UNIQUE,
  estado         ENUM('pendiente','pagado','fallido') NOT NULL DEFAULT 'pendiente',
  periodo_inicio DATETIME NULL,
  periodo_fin    DATETIME NULL,
  creado_en      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (perfil_id)  REFERENCES perfiles_proveedor(id) ON DELETE CASCADE
) ENGINE=InnoDB;

ALTER TABLE proveedores
  ADD CONSTRAINT fk_proveedor_perfil FOREIGN KEY (perfil_id) REFERENCES perfiles_proveedor(id) ON DELETE SET NULL;
