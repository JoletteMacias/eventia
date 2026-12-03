-- =====================================================
-- Eventia v1.0.0 - Base de datos (instalación NUEVA)
-- MySQL 8 / MariaDB 10.4+
-- ¡OJO! Borra la base eventia si existe. Para actualizar una base con datos
-- usa migracion_v1.sql en lugar de este archivo.
-- =====================================================

SET NAMES utf8mb4;

DROP DATABASE IF EXISTS eventia;
CREATE DATABASE eventia CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eventia;

-- -----------------------------------------------------
-- Usuarios (organizadores)
-- -----------------------------------------------------
CREATE TABLE usuarios (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  telefono      VARCHAR(20)  NULL,
  tipo_cuenta   ENUM('independiente','emprendedor','empresa','personal') NOT NULL DEFAULT 'personal',
  rol           ENUM('organizador','proveedor') NOT NULL DEFAULT 'organizador',
  privacidad_aceptada_en DATETIME NULL,
  privacidad_version     VARCHAR(20) NULL,
  creado_en     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Intentos fallidos de inicio de sesión (límite contra fuerza bruta)
-- -----------------------------------------------------
CREATE TABLE intentos_login (
  clave           CHAR(64) NOT NULL PRIMARY KEY,
  intentos        INT NOT NULL DEFAULT 0,
  actualizado_en  DATETIME NOT NULL,
  bloqueado_hasta DATETIME NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Sesiones: guarda el identificador (jti) de cada JWT emitido.
-- Al cerrar sesión se borra y el JWT deja de servir aunque no haya vencido.
-- -----------------------------------------------------
CREATE TABLE sesiones (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  jti        CHAR(32) NOT NULL UNIQUE,
  ip         VARCHAR(45) NULL,
  expira_en  DATETIME NOT NULL,
  creado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Eventos
-- -----------------------------------------------------
CREATE TABLE eventos (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id  INT NOT NULL,
  nombre      VARCHAR(150) NOT NULL,
  tipo        ENUM('social','academico','empresarial','otro') NOT NULL DEFAULT 'social',
  descripcion TEXT NULL,
  fecha       DATE NOT NULL,
  hora        TIME NULL,
  lugar       VARCHAR(200) NULL,
  lat         DECIMAL(10,7) NULL,
  lng         DECIMAL(10,7) NULL,
  place_id    VARCHAR(300) NULL,
  imagen_clave VARCHAR(255) NULL,
  presupuesto DECIMAL(12,2) NOT NULL DEFAULT 0,
  estado      ENUM('planeacion','confirmado','realizado','cancelado') NOT NULL DEFAULT 'planeacion',
  creado_en   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Invitados (con token para invitación digital / RSVP)
-- -----------------------------------------------------
CREATE TABLE invitados (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  evento_id        INT NOT NULL,
  nombre           VARCHAR(150) NOT NULL,
  email            VARCHAR(150) NULL,
  telefono         VARCHAR(20)  NULL,
  acompanantes     INT NOT NULL DEFAULT 0,
  estado           ENUM('pendiente','confirmado','rechazado') NOT NULL DEFAULT 'pendiente',
  mensaje          VARCHAR(500) NULL,
  token            CHAR(32) NOT NULL UNIQUE,
  token_expira_en  DATETIME NULL,
  enviado_en       DATETIME NULL,
  enviado_por      VARCHAR(10) NULL,
  recordatorio_en  DATETIME NULL,
  respondido_en    DATETIME NULL,
  creado_en        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Proveedores
-- -----------------------------------------------------
CREATE TABLE proveedores (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  evento_id   INT NOT NULL,
  perfil_id   INT NULL,
  nombre      VARCHAR(150) NOT NULL,
  servicio    VARCHAR(100) NOT NULL,
  contacto    VARCHAR(100) NULL,
  telefono    VARCHAR(20)  NULL,
  email       VARCHAR(150) NULL,
  direccion   VARCHAR(200) NULL,
  lat         DECIMAL(10,7) NULL,
  lng         DECIMAL(10,7) NULL,
  costo       DECIMAL(12,2) NOT NULL DEFAULT 0,
  estado      ENUM('cotizando','contratado','pagado','cancelado') NOT NULL DEFAULT 'cotizando',
  notas       VARCHAR(500) NULL,
  creado_en   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Gastos (control de presupuesto)
-- -----------------------------------------------------
CREATE TABLE gastos (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  evento_id    INT NOT NULL,
  proveedor_id INT NULL,
  concepto     VARCHAR(150) NOT NULL,
  categoria    VARCHAR(60)  NOT NULL DEFAULT 'General',
  monto        DECIMAL(12,2) NOT NULL,
  fecha        DATE NOT NULL,
  pagado       TINYINT(1) NOT NULL DEFAULT 0,
  comprobante_clave VARCHAR(120) NULL,
  comprobante_tipo  VARCHAR(50)  NULL,
  creado_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id)    REFERENCES eventos(id)     ON DELETE CASCADE,
  FOREIGN KEY (proveedor_id) REFERENCES proveedores(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Tareas
-- -----------------------------------------------------
CREATE TABLE tareas (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  evento_id    INT NOT NULL,
  titulo       VARCHAR(150) NOT NULL,
  descripcion  VARCHAR(500) NULL,
  responsable  VARCHAR(100) NULL,
  fecha_limite DATE NULL,
  prioridad    ENUM('baja','media','alta') NOT NULL DEFAULT 'media',
  completada   TINYINT(1) NOT NULL DEFAULT 0,
  creado_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Cronograma (actividades del día del evento)
-- -----------------------------------------------------
CREATE TABLE cronograma (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  evento_id    INT NOT NULL,
  actividad    VARCHAR(150) NOT NULL,
  descripcion  VARCHAR(500) NULL,
  hora_inicio  TIME NOT NULL,
  hora_fin     TIME NULL,
  responsable  VARCHAR(100) NULL,
  creado_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Notificaciones
-- -----------------------------------------------------
CREATE TABLE notificaciones (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id  INT NOT NULL,
  evento_id   INT NULL,
  tipo        ENUM('rsvp','tarea','presupuesto','pago','conflicto','evento','solicitud','plan','sistema') NOT NULL DEFAULT 'sistema',
  titulo      VARCHAR(150) NOT NULL,
  mensaje     VARCHAR(500) NOT NULL,
  clave       VARCHAR(100) NULL,
  leida       TINYINT(1) NOT NULL DEFAULT 0,
  creado_en   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_notif_clave (usuario_id, clave),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (evento_id)  REFERENCES eventos(id)  ON DELETE CASCADE
) ENGINE=InnoDB;

-- =====================================================
-- DIRECTORIO DE PROVEEDORES
-- =====================================================
-- -----------------------------------------------------
-- Perfil público del proveedor en el directorio
-- -----------------------------------------------------
CREATE TABLE perfiles_proveedor (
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
  place_id        VARCHAR(300) NULL,
  precio_desde    DECIMAL(12,2) NULL,
  precio_hasta    DECIMAL(12,2) NULL,
  foto_clave      VARCHAR(255) NULL,
  logo_clave      VARCHAR(255) NULL,
  publicado       TINYINT(1) NOT NULL DEFAULT 0,
  destacado_hasta DATETIME NULL,
  creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_perfil_busqueda (publicado, categoria),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Servicios y precios del proveedor
CREATE TABLE servicios_proveedor (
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
CREATE TABLE fotos_proveedor (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  perfil_id INT NOT NULL,
  clave     VARCHAR(255) NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (perfil_id) REFERENCES perfiles_proveedor(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Reseñas: solo un organizador que ya pidió cotización puede calificar (una por proveedor)
CREATE TABLE resenas (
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
CREATE TABLE solicitudes (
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
CREATE TABLE visitas_perfil (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  perfil_id    INT NOT NULL,
  visitante_id INT NOT NULL,
  fecha        DATE NOT NULL,
  UNIQUE KEY uq_visita (perfil_id, visitante_id, fecha),
  FOREIGN KEY (perfil_id) REFERENCES perfiles_proveedor(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Pagos del plan mensual ($250 MXN) que hace destacado al proveedor
CREATE TABLE pagos (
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

-- -----------------------------------------------------
-- Dispositivos (tokens de Firebase Cloud Messaging para push)
-- -----------------------------------------------------
CREATE TABLE dispositivos (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id     INT NOT NULL,
  token          VARCHAR(255) NOT NULL UNIQUE,
  plataforma     ENUM('android','ios','web') NOT NULL DEFAULT 'android',
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Datos de prueba
-- Usuario: demo@eventia.com  /  Contraseña: demo1234
-- -----------------------------------------------------
INSERT INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, privacidad_aceptada_en, privacidad_version) VALUES
('Usuario Demo', 'demo@eventia.com', '$2y$10$n96n3PkTV6cYCVGhla/NoetSrDc8GDz3HGJgbJ3YTZAULGE2z2bqi', '4491234567', 'independiente', NOW(), '2026-10-16');

INSERT INTO eventos (usuario_id, nombre, tipo, descripcion, fecha, hora, lugar, lat, lng, presupuesto, estado) VALUES
(1, 'Graduación IDGS 2026', 'academico', 'Ceremonia y cena de graduación del grupo.', DATE_ADD(CURDATE(), INTERVAL 30 DAY), '18:00:00', 'Salón Las Palmas, Aguascalientes', 21.8852560, -102.2915770, 45000.00, 'planeacion');

INSERT INTO invitados (evento_id, nombre, email, telefono, acompanantes, estado, token) VALUES
(1, 'Ana López',     'ana@correo.com',    '4490000001', 1, 'confirmado', MD5(CONCAT(UUID(), RAND()))),
(1, 'Carlos Ruiz',   'carlos@correo.com', '4490000002', 0, 'pendiente',  MD5(CONCAT(UUID(), RAND()))),
(1, 'María Pérez',   'maria@correo.com',  '4490000003', 2, 'rechazado',  MD5(CONCAT(UUID(), RAND())));

-- Vigencia de los enlaces: hasta el día siguiente al evento
UPDATE invitados i JOIN eventos e ON e.id = i.evento_id
   SET i.token_expira_en = CONCAT(DATE_ADD(e.fecha, INTERVAL 1 DAY), ' 23:59:59');

INSERT INTO proveedores (evento_id, nombre, servicio, contacto, telefono, costo, estado) VALUES
(1, 'Banquetes Delicia', 'Comida',     'Laura Gómez', '4491112233', 18000.00, 'contratado'),
(1, 'DJ Pulse',          'Música',     'Pedro Sanz',  '4494445566',  6500.00, 'cotizando');

UPDATE proveedores SET direccion = 'Av. Universidad 940, Aguascalientes', lat = 21.9136400, lng = -102.3160900 WHERE id = 1;

INSERT INTO gastos (evento_id, proveedor_id, concepto, categoria, monto, fecha, pagado) VALUES
(1, 1, 'Anticipo banquete', 'Comida',      9000.00, CURDATE(), 1),
(1, NULL, 'Decoración de mesas', 'Decoración', 3500.00, CURDATE(), 0),
(1, 1, 'Segundo pago banquete', 'Comida', 9000.00, DATE_ADD(CURDATE(), INTERVAL 2 DAY), 0);

INSERT INTO tareas (evento_id, titulo, descripcion, responsable, fecha_limite, prioridad, completada) VALUES
(1, 'Confirmar salón',        'Firmar contrato y pagar anticipo', 'Usuario Demo', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'alta', 0),
(1, 'Enviar invitaciones',    'Compartir los enlaces a los invitados', 'Usuario Demo', DATE_ADD(CURDATE(), INTERVAL 7 DAY), 'media', 0),
(1, 'Elegir menú',            NULL, 'Usuario Demo', DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'media', 1);

INSERT INTO cronograma (evento_id, actividad, descripcion, hora_inicio, hora_fin, responsable) VALUES
(1, 'Recepción de invitados', NULL, '18:00:00', '18:45:00', 'Edecanes'),
(1, 'Ceremonia',             'Entrega de reconocimientos', '19:00:00', '20:00:00', 'Coordinación'),
(1, 'Cena',                  NULL, '20:00:00', '21:30:00', 'Banquetes Delicia'),
(1, 'Baile',                 NULL, '21:30:00', '01:00:00', 'DJ Pulse');
