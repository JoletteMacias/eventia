-- =====================================================
-- Eventia v1.0.0 - DATOS DE PRUEBA (todos ficticios)
-- Ejecutar en phpMyAdmin > eventia > SQL, DESPUÉS de eventia.sql o migracion_v1.sql.
-- Agrega 5 eventos con proveedores, gastos, invitados, tareas y cronograma a la cuenta
-- indicada abajo, y llena el DIRECTORIO con 10 proveedores (con servicios, reseñas,
-- cotizaciones y 3 destacados). Cuenta de proveedor para probar: proveedor@eventia.com / demo1234
-- Si lo ejecutas dos veces, los eventos se duplican (el directorio no).
-- =====================================================
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eventia;

-- Cuenta a la que se le agregan los datos (cámbiala por tu correo si quieres)
SET @correo := 'demo@eventia.com';
SET @uid := (SELECT id FROM usuarios WHERE email = CONVERT(@correo USING utf8mb4) COLLATE utf8mb4_unicode_ci);

-- Si la cuenta no existe, se detiene aquí con un error claro
SELECT IF(@uid IS NULL, CONCAT('No existe el usuario ', @correo), 'Usuario encontrado') AS aviso;
INSERT INTO eventos (usuario_id, nombre, fecha) SELECT NULL, 'x', CURDATE() FROM DUAL WHERE @uid IS NULL;

-- =====================================================
-- 1) BODA
-- =====================================================
INSERT INTO eventos (usuario_id, nombre, tipo, descripcion, fecha, hora, lugar, lat, lng, presupuesto, estado) VALUES
(@uid, 'Boda Sofía y Daniel', 'social', 'Ceremonia civil, cena y fiesta para 150 invitados.',
 DATE_ADD(CURDATE(), INTERVAL 45 DAY), '17:00:00', 'Hacienda Los Arcos, Aguascalientes', 21.8512300, -102.3189400, 180000.00, 'confirmado');
SET @e := LAST_INSERT_ID();

INSERT INTO proveedores (evento_id, nombre, servicio, contacto, telefono, email, direccion, lat, lng, costo, estado, notas) VALUES
(@e, 'Hacienda Los Arcos',        'Lugar',        'Marcela Ríos',    '4495550101', 'eventos@haciendalosarcos.example.com', 'Carretera a Calvillo km 8, Aguascalientes', 21.8512300, -102.3189400, 55000.00, 'contratado', 'Incluye mobiliario y estacionamiento'),
(@e, 'Banquetes La Mesa Real',    'Comida',       'Jorge Medina',    '4495550102', 'ventas@lamesareal.example.com',        'Av. Convención 1914 #220, Aguascalientes', 21.8890100, -102.2965300, 62000.00, 'contratado', 'Menú de 3 tiempos, 150 personas'),
(@e, 'Grupo Versátil Fuego Azul', 'Música',       'Ricardo Luna',    '4495550103', 'contacto@fuegoazul.example.com',       'Calle Morelos 45, Centro, Aguascalientes', 21.8815600, -102.2963100, 18000.00, 'cotizando', '5 horas de música en vivo'),
(@e, 'Flores y Detalles Alba',    'Decoración',   'Alba Torres',     '4495550104', 'alba@floresalba.example.com',          'Av. López Mateos 310, Aguascalientes',     21.8798200, -102.2915600, 14500.00, 'contratado', 'Centros de mesa y arco floral'),
(@e, 'Lente Dorado Fotografía',   'Fotografía',   'Paola Herrera',   '4495550105', 'paola@lentedorado.example.com',        'Calle Nieto 120, Aguascalientes',          21.8832400, -102.2950700, 16000.00, 'pagado',     'Foto y video, álbum incluido'),
(@e, 'Pastelería Dulce Encanto',  'Pastel',       'Luisa Campos',    '4495550106', 'pedidos@dulceencanto.example.com',     'Av. Héroe de Nacozari 980, Aguascalientes',21.8720100, -102.2856400,  4800.00, 'cotizando',  'Pastel de 4 pisos');

INSERT INTO gastos (evento_id, proveedor_id, concepto, categoria, monto, fecha, pagado) VALUES
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Hacienda Los Arcos'),       'Anticipo del salón',        'Lugar',      27500.00, DATE_SUB(CURDATE(), INTERVAL 20 DAY), 1),
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Hacienda Los Arcos'),       'Liquidación del salón',     'Lugar',      27500.00, DATE_ADD(CURDATE(), INTERVAL 2 DAY),  0),
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Banquetes La Mesa Real'),   'Anticipo banquete (50 %)',  'Comida',     31000.00, DATE_SUB(CURDATE(), INTERVAL 10 DAY), 1),
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Lente Dorado Fotografía'),  'Paquete foto y video',      'Fotografía', 16000.00, DATE_SUB(CURDATE(), INTERVAL 5 DAY),  1),
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Flores y Detalles Alba'),   'Anticipo decoración',       'Decoración',  7000.00, DATE_ADD(CURDATE(), INTERVAL 7 DAY),  0),
(@e, NULL,                                                                                  'Invitaciones impresas',     'Invitaciones',3200.00, DATE_SUB(CURDATE(), INTERVAL 15 DAY), 1),
(@e, NULL,                                                                                  'Vestido de novia (ajustes)','Vestuario',   4500.00, DATE_ADD(CURDATE(), INTERVAL 14 DAY), 0);

INSERT INTO invitados (evento_id, nombre, email, telefono, acompanantes, estado, mensaje, token, respondido_en) VALUES
(@e, 'Fernanda Castillo',  'fernanda.castillo@example.com', '4495550201', 1, 'confirmado', '¡Ahí estaremos!',            MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Héctor Ramírez',     'hector.ramirez@example.com',    '4495550202', 2, 'confirmado', NULL,                         MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Gabriela Núñez',     'gabriela.nunez@example.com',    '4495550203', 0, 'pendiente',  NULL,                         MD5(CONCAT(UUID(), RAND())), NULL),
(@e, 'Tomás Aguilar',      'tomas.aguilar@example.com',     NULL,         1, 'pendiente',  NULL,                         MD5(CONCAT(UUID(), RAND())), NULL),
(@e, 'Mariana Ortega',     NULL,                            '4495550205', 0, 'rechazado',  'Estaré de viaje, felicidades',MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Arturo Delgado',     'arturo.delgado@example.com',    '4495550206', 3, 'confirmado', NULL,                         MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Claudia Vega',       'claudia.vega@example.com',      '4495550207', 1, 'pendiente',  NULL,                         MD5(CONCAT(UUID(), RAND())), NULL),
(@e, 'Rodrigo Salinas',    'rodrigo.salinas@example.com',   '4495550208', 0, 'pendiente',  NULL,                         MD5(CONCAT(UUID(), RAND())), NULL);

INSERT INTO tareas (evento_id, titulo, descripcion, responsable, fecha_limite, prioridad, completada) VALUES
(@e, 'Firmar contrato del salón',     NULL,                                 'Sofía',  DATE_SUB(CURDATE(), INTERVAL 25 DAY), 'alta',  1),
(@e, 'Prueba de menú',                'Elegir entre 3 opciones de plato fuerte', 'Daniel', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'alta', 0),
(@e, 'Confirmar grupo musical',       'Pedir repertorio',                   'Daniel', DATE_ADD(CURDATE(), INTERVAL 5 DAY),  'media', 0),
(@e, 'Enviar invitaciones digitales', NULL,                                 'Sofía',  DATE_SUB(CURDATE(), INTERVAL 2 DAY),  'media', 0),
(@e, 'Recoger anillos',               NULL,                                 'Daniel', DATE_ADD(CURDATE(), INTERVAL 30 DAY), 'baja',  0);

INSERT INTO cronograma (evento_id, actividad, descripcion, hora_inicio, hora_fin, responsable) VALUES
(@e, 'Recepción de invitados', 'Cóctel de bienvenida', '17:00:00', '17:45:00', 'Hacienda Los Arcos'),
(@e, 'Ceremonia civil',        NULL,                   '18:00:00', '18:45:00', 'Juez del Registro Civil'),
(@e, 'Sesión de fotos',        'Fotos con familiares', '18:30:00', '19:15:00', 'Lente Dorado Fotografía'),
(@e, 'Cena',                   'Menú de 3 tiempos',    '19:30:00', '21:00:00', 'Banquetes La Mesa Real'),
(@e, 'Vals y brindis',         NULL,                   '21:00:00', '21:30:00', 'Novios'),
(@e, 'Baile',                  NULL,                   '21:30:00', '02:00:00', 'Grupo Versátil Fuego Azul');

-- =====================================================
-- 2) XV AÑOS
-- =====================================================
INSERT INTO eventos (usuario_id, nombre, tipo, descripcion, fecha, hora, lugar, lat, lng, presupuesto, estado) VALUES
(@uid, 'XV años de Valeria', 'social', 'Misa, recepción y fiesta temática de jardín.',
 DATE_ADD(CURDATE(), INTERVAL 20 DAY), '20:00:00', 'Salón Jardín Primavera, Aguascalientes', 21.9012400, -102.2758300, 95000.00, 'planeacion');
SET @e := LAST_INSERT_ID();

INSERT INTO proveedores (evento_id, nombre, servicio, contacto, telefono, email, direccion, lat, lng, costo, estado, notas) VALUES
(@e, 'Salón Jardín Primavera', 'Lugar',       'Esteban Flores', '4495550301', 'reservas@jardinprimavera.example.com', 'Av. Siglo XXI 4500, Aguascalientes', 21.9012400, -102.2758300, 30000.00, 'contratado', NULL),
(@e, 'Taquizas Don Chuy',      'Comida',      'Jesús Pedroza',  '4495550302', NULL,                                   'Calle Zaragoza 88, Aguascalientes',  21.8790500, -102.2990200, 15000.00, 'contratado', 'Taquiza para 120 personas'),
(@e, 'DJ Neón Sound',          'Música',      'Iván Robles',    '4495550303', 'neonsound@example.com',                'Fracc. Bosques del Prado, Aguascalientes', 21.9105300, -102.3102800, 8500.00, 'cotizando', 'Incluye pista iluminada'),
(@e, 'Globos y Más Fiesta',    'Decoración',  'Karla Méndez',   '4495550304', NULL,                                   'Calle Madero 501, Aguascalientes',   21.8826700, -102.2930900,  6200.00, 'cotizando', NULL);

INSERT INTO gastos (evento_id, proveedor_id, concepto, categoria, monto, fecha, pagado) VALUES
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Salón Jardín Primavera'), 'Renta del salón',     'Lugar',     30000.00, DATE_SUB(CURDATE(), INTERVAL 8 DAY), 1),
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Taquizas Don Chuy'),      'Anticipo taquiza',    'Comida',     5000.00, DATE_ADD(CURDATE(), INTERVAL 1 DAY), 0),
(@e, NULL,                                                                                'Vestido de XV años',  'Vestuario', 12000.00, DATE_SUB(CURDATE(), INTERVAL 30 DAY), 1),
(@e, NULL,                                                                                'Recuerdos',           'Otros',      3800.00, DATE_ADD(CURDATE(), INTERVAL 10 DAY), 0);

INSERT INTO invitados (evento_id, nombre, email, telefono, acompanantes, estado, token, respondido_en) VALUES
(@e, 'Familia González Pérez', 'gonzalez.perez@example.com', '4495550401', 3, 'confirmado', MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Diana Morales',          'diana.morales@example.com',  '4495550402', 0, 'confirmado', MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Luis Ángel Ibarra',      NULL,                         '4495550403', 1, 'pendiente',  MD5(CONCAT(UUID(), RAND())), NULL),
(@e, 'Ximena Chávez',          'ximena.chavez@example.com',  NULL,         0, 'pendiente',  MD5(CONCAT(UUID(), RAND())), NULL),
(@e, 'Familia Reyes Soto',     'reyes.soto@example.com',     '4495550405', 4, 'pendiente',  MD5(CONCAT(UUID(), RAND())), NULL);

INSERT INTO tareas (evento_id, titulo, responsable, fecha_limite, prioridad, completada) VALUES
(@e, 'Ensayar el vals',          'Valeria', DATE_ADD(CURDATE(), INTERVAL 10 DAY), 'alta',  0),
(@e, 'Contratar DJ',             'Mamá',    DATE_ADD(CURDATE(), INTERVAL 2 DAY),  'alta',  0),
(@e, 'Elegir recuerdos',         'Valeria', DATE_SUB(CURDATE(), INTERVAL 3 DAY),  'media', 1);

INSERT INTO cronograma (evento_id, actividad, hora_inicio, hora_fin, responsable) VALUES
(@e, 'Llegada de invitados', '20:00:00', '20:30:00', 'Salón'),
(@e, 'Entrada de Valeria',   '20:45:00', '21:00:00', 'Chambelanes'),
(@e, 'Vals',                 '21:00:00', '21:20:00', 'Valeria y chambelanes'),
(@e, 'Cena (taquiza)',       '21:30:00', '22:30:00', 'Taquizas Don Chuy'),
(@e, 'Baile',                '22:30:00', '02:00:00', 'DJ Neón Sound');

-- =====================================================
-- 3) EVENTO EMPRESARIAL
-- =====================================================
INSERT INTO eventos (usuario_id, nombre, tipo, descripcion, fecha, hora, lugar, lat, lng, presupuesto, estado) VALUES
(@uid, 'Lanzamiento App NovaPay', 'empresarial', 'Presentación del producto a clientes y prensa local.',
 DATE_ADD(CURDATE(), INTERVAL 12 DAY), '10:00:00', 'Centro de Convenciones Plaza Norte, Aguascalientes', 21.9231500, -102.2881700, 60000.00, 'confirmado');
SET @e := LAST_INSERT_ID();

INSERT INTO proveedores (evento_id, nombre, servicio, contacto, telefono, email, direccion, lat, lng, costo, estado) VALUES
(@e, 'Centro de Convenciones Plaza Norte', 'Lugar',          'Andrea Salas',  '4495550501', 'ventas@plazanorte.example.com', 'Blvd. Zacatecas Norte 1200, Aguascalientes', 21.9231500, -102.2881700, 22000.00, 'pagado'),
(@e, 'Coffee Break Express',                'Comida',         'Raúl Cortés',   '4495550502', 'raul@coffeeexpress.example.com', 'Av. Universidad 1001, Aguascalientes',       21.9120400, -102.3155600,  9500.00, 'contratado'),
(@e, 'AudioVisual Pro AGS',                 'Audio y video',  'Sergio Lara',   '4495550503', 'renta@avpro.example.com',        'Calle 5 de Mayo 700, Aguascalientes',        21.8851200, -102.2948300, 12500.00, 'contratado'),
(@e, 'Impresos Rápidos del Centro',         'Impresión',      'Norma Gil',     '4495550504', NULL,                             'Calle Juárez 230, Aguascalientes',           21.8834900, -102.2957400,  3400.00, 'cotizando');

INSERT INTO gastos (evento_id, proveedor_id, concepto, categoria, monto, fecha, pagado) VALUES
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Centro de Convenciones Plaza Norte'), 'Renta de sala',        'Lugar',      22000.00, DATE_SUB(CURDATE(), INTERVAL 6 DAY), 1),
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='AudioVisual Pro AGS'),                'Pantallas y sonido',   'Música',     12500.00, DATE_ADD(CURDATE(), INTERVAL 3 DAY), 0),
(@e, (SELECT id FROM proveedores WHERE evento_id=@e AND nombre='Coffee Break Express'),               'Coffee break 80 pax',  'Comida',      9500.00, DATE_ADD(CURDATE(), INTERVAL 11 DAY), 0),
(@e, NULL,                                                                                            'Anuncios en redes',    'Otros',      15000.00, DATE_SUB(CURDATE(), INTERVAL 2 DAY), 1);

INSERT INTO invitados (evento_id, nombre, email, telefono, acompanantes, estado, token, respondido_en) VALUES
(@e, 'Lic. Patricia Hernández', 'p.hernandez@example.com', '4495550601', 0, 'confirmado', MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Ing. Mauricio Ruiz',      'm.ruiz@example.com',      '4495550602', 1, 'pendiente',  MD5(CONCAT(UUID(), RAND())), NULL),
(@e, 'Periódico El Mirador',    'prensa@example.com',      NULL,         2, 'confirmado', MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Comercializadora Delta',  'compras@example.com',     '4495550604', 1, 'rechazado',  MD5(CONCAT(UUID(), RAND())), NOW());

INSERT INTO tareas (evento_id, titulo, responsable, fecha_limite, prioridad, completada) VALUES
(@e, 'Preparar presentación',   'Equipo de marketing', DATE_ADD(CURDATE(), INTERVAL 8 DAY), 'alta',  0),
(@e, 'Probar equipo de audio',  'Sergio Lara',         DATE_ADD(CURDATE(), INTERVAL 11 DAY),'media', 0),
(@e, 'Enviar boletín de prensa','Equipo de marketing', DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'alta',  0);

INSERT INTO cronograma (evento_id, actividad, hora_inicio, hora_fin, responsable) VALUES
(@e, 'Registro y coffee break', '10:00:00', '10:45:00', 'Coffee Break Express'),
(@e, 'Presentación de NovaPay', '11:00:00', '12:00:00', 'Director general'),
(@e, 'Demostración en vivo',    '12:00:00', '12:45:00', 'Equipo de producto'),
(@e, 'Preguntas de la prensa',  '12:30:00', '13:15:00', 'Comunicación');

-- =====================================================
-- 4) EVENTO ACADÉMICO
-- =====================================================
INSERT INTO eventos (usuario_id, nombre, tipo, descripcion, fecha, hora, lugar, lat, lng, presupuesto, estado) VALUES
(@uid, 'Congreso Estatal de Ingeniería 2026', 'academico', 'Conferencias, talleres y concurso de proyectos.',
 DATE_ADD(CURDATE(), INTERVAL 60 DAY), '09:00:00', 'Auditorio Central, Aguascalientes', 21.9139800, -102.3166000, 40000.00, 'planeacion');
SET @e := LAST_INSERT_ID();

INSERT INTO proveedores (evento_id, nombre, servicio, contacto, telefono, costo, estado) VALUES
(@e, 'Lonas y Gafetes Express', 'Impresión', 'Óscar Peña',   '4495550701',  5200.00, 'cotizando'),
(@e, 'Comedor Universitario',   'Comida',    'Rosa Vázquez', '4495550702', 14000.00, 'cotizando');

INSERT INTO gastos (evento_id, proveedor_id, concepto, categoria, monto, fecha, pagado) VALUES
(@e, NULL, 'Reconocimientos para ponentes', 'Otros', 2400.00, DATE_ADD(CURDATE(), INTERVAL 40 DAY), 0);

INSERT INTO invitados (evento_id, nombre, email, acompanantes, estado, token) VALUES
(@e, 'Dra. Elena Márquez (ponente)', 'e.marquez@example.com', 0, 'pendiente', MD5(CONCAT(UUID(), RAND()))),
(@e, 'Mtro. Julio Sandoval (ponente)', 'j.sandoval@example.com', 0, 'pendiente', MD5(CONCAT(UUID(), RAND())));

INSERT INTO tareas (evento_id, titulo, responsable, fecha_limite, prioridad, completada) VALUES
(@e, 'Abrir registro de asistentes', 'Comité organizador', DATE_ADD(CURDATE(), INTERVAL 15 DAY), 'alta', 0),
(@e, 'Confirmar ponentes',           'Comité académico',   DATE_ADD(CURDATE(), INTERVAL 20 DAY), 'media', 0);

INSERT INTO cronograma (evento_id, actividad, hora_inicio, hora_fin, responsable) VALUES
(@e, 'Inauguración',          '09:00:00', '09:30:00', 'Comité organizador'),
(@e, 'Conferencia magistral', '09:30:00', '11:00:00', 'Dra. Elena Márquez'),
(@e, 'Talleres simultáneos',  '11:30:00', '14:00:00', 'Ponentes');

-- =====================================================
-- 5) EVENTO PASADO (para el filtro "Pasados")
-- =====================================================
INSERT INTO eventos (usuario_id, nombre, tipo, descripcion, fecha, hora, lugar, presupuesto, estado) VALUES
(@uid, 'Posada de la oficina', 'empresarial', 'Convivio de fin de año del equipo.',
 DATE_SUB(CURDATE(), INTERVAL 10 DAY), '19:00:00', 'Restaurante La Terraza, Aguascalientes', 15000.00, 'realizado');
SET @e := LAST_INSERT_ID();

INSERT INTO gastos (evento_id, concepto, categoria, monto, fecha, pagado) VALUES
(@e, 'Cena para 25 personas', 'Comida', 11250.00, DATE_SUB(CURDATE(), INTERVAL 10 DAY), 1),
(@e, 'Intercambio de regalos', 'Otros',  2500.00, DATE_SUB(CURDATE(), INTERVAL 12 DAY), 1);

INSERT INTO invitados (evento_id, nombre, estado, acompanantes, token, respondido_en) VALUES
(@e, 'Karen Ibáñez', 'confirmado', 0, MD5(CONCAT(UUID(), RAND())), NOW()),
(@e, 'Pedro Alvarado', 'confirmado', 0, MD5(CONCAT(UUID(), RAND())), NOW());


-- =====================================================
-- 6) DIRECTORIO DE PROVEEDORES (cuentas de proveedor, perfiles, servicios,
--    reseñas, cotizaciones, visitas y planes). Contraseña de todas: demo1234
-- =====================================================
SET @hash := '$2y$10$n96n3PkTV6cYCVGhla/NoetSrDc8GDz3HGJgbJ3YTZAULGE2z2bqi';

-- Lente Dorado Fotografía
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Daniel Rivas', 'proveedor@eventia.com', @hash, '4495551001', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'proveedor@eventia.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'Lente Dorado Fotografía', 'fotografia', 'Fotógrafo de bodas y XV años en Aguascalientes. Más de 8 años cubriendo eventos; entrego galería en línea en 15 días.', '4495551001', '4495551001', 'proveedor@eventia.com', 'Calle Nieto 120, Centro, Aguascalientes', 21.88324, -102.29507, 1, DATE_ADD(NOW(), INTERVAL 20 DAY));
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'Paquete XV años', 'Sesión previa, cobertura de 6 horas y 300 fotos editadas', 6500, 'evento' UNION ALL SELECT @p, 'Paquete boda', 'Cobertura de 8 horas, 2 fotógrafos, álbum impreso', 14500, 'evento' UNION ALL SELECT @p, 'Video resumen', 'Video de 3 a 5 minutos con dron', 5500, 'evento') s WHERE @nuevo > 0;
INSERT INTO pagos (usuario_id, perfil_id, monto, metodo, referencia, estado, periodo_inicio, periodo_fin) SELECT @u, @p, 250, 'simulado', CONCAT('SIM-DEMO-', @p, '-', UNIX_TIMESTAMP()), 'pagado', DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_ADD(NOW(), INTERVAL 20 DAY) FROM DUAL WHERE @nuevo > 0;
SET @prov1 := @p;

-- Banquetes La Mesa Real
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Jorge Medina', 'ventas@lamesareal.example.com', @hash, '4495551002', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'ventas@lamesareal.example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'Banquetes La Mesa Real', 'comida', 'Banquetes de 3 y 4 tiempos, taquizas y coffee breaks. Incluye meseros, loza y mantelería.', '4495551002', '4495551002', 'ventas@lamesareal.example.com', 'Av. Convención 1914 #220, Aguascalientes', 21.88901, -102.29653, 1, DATE_ADD(NOW(), INTERVAL 20 DAY));
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'Menú 3 tiempos', 'Entrada, plato fuerte y postre; mínimo 80 personas', 380, 'persona' UNION ALL SELECT @p, 'Taquiza', '6 guisados, tortillas hechas a mano y salsas', 190, 'persona' UNION ALL SELECT @p, 'Coffee break', 'Café, té, galletas y fruta', 85, 'persona') s WHERE @nuevo > 0;
INSERT INTO pagos (usuario_id, perfil_id, monto, metodo, referencia, estado, periodo_inicio, periodo_fin) SELECT @u, @p, 250, 'simulado', CONCAT('SIM-DEMO-', @p, '-', UNIX_TIMESTAMP()), 'pagado', DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_ADD(NOW(), INTERVAL 20 DAY) FROM DUAL WHERE @nuevo > 0;
SET @prov2 := @p;

-- Hacienda Los Arcos
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Marcela Ríos', 'eventos@haciendalosarcos.example.com', @hash, '4495551003', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'eventos@haciendalosarcos.example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'Hacienda Los Arcos', 'lugar', 'Hacienda para 300 personas con jardín, capilla y estacionamiento. Incluye mobiliario básico.', '4495551003', '4495551003', 'eventos@haciendalosarcos.example.com', 'Carretera a Calvillo km 8, Aguascalientes', 21.85123, -102.31894, 1, DATE_ADD(NOW(), INTERVAL 20 DAY));
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'Renta sábado', '10 horas, jardín y salón', 55000, 'evento' UNION ALL SELECT @p, 'Renta viernes o domingo', '10 horas, jardín y salón', 42000, 'evento') s WHERE @nuevo > 0;
INSERT INTO pagos (usuario_id, perfil_id, monto, metodo, referencia, estado, periodo_inicio, periodo_fin) SELECT @u, @p, 250, 'simulado', CONCAT('SIM-DEMO-', @p, '-', UNIX_TIMESTAMP()), 'pagado', DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_ADD(NOW(), INTERVAL 20 DAY) FROM DUAL WHERE @nuevo > 0;
SET @prov3 := @p;

-- Grupo Versátil Fuego Azul
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Ricardo Luna', 'contacto@fuegoazul.example.com', @hash, '4495551004', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'contacto@fuegoazul.example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'Grupo Versátil Fuego Azul', 'musica', 'Grupo versátil de 7 integrantes: cumbia, banda, rock en español y baladas. Incluye sonido e iluminación.', '4495551004', '4495551004', 'contacto@fuegoazul.example.com', 'Calle Morelos 45, Centro, Aguascalientes', 21.88156, -102.29631, 1, NULL);
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, '5 horas de música', 'Grupo completo con sonido', 18000, 'evento' UNION ALL SELECT @p, 'Hora extra', NULL, 3200, 'hora') s WHERE @nuevo > 0;
SET @prov4 := @p;

-- DJ Neón Sound
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Iván Robles', 'neonsound@example.com', @hash, '4495551005', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'neonsound@example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'DJ Neón Sound', 'musica', 'DJ para XV años, bodas y fiestas empresariales. Pista iluminada y pantalla LED opcional.', '4495551005', '4495551005', 'neonsound@example.com', 'Fracc. Bosques del Prado, Aguascalientes', 21.91053, -102.31028, 1, NULL);
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'DJ 5 horas', 'Audio, luces robóticas y máquina de humo', 7500, 'evento' UNION ALL SELECT @p, 'Pista iluminada 5x5', NULL, 4500, 'evento') s WHERE @nuevo > 0;
SET @prov5 := @p;

-- Flores y Detalles Alba
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Alba Torres', 'alba@floresalba.example.com', @hash, '4495551006', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'alba@floresalba.example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'Flores y Detalles Alba', 'decoracion', 'Arreglos florales, centros de mesa, arcos y decoración temática.', '4495551006', '4495551006', 'alba@floresalba.example.com', 'Av. López Mateos 310, Aguascalientes', 21.87982, -102.29156, 1, NULL);
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'Centro de mesa natural', NULL, 650, 'pieza' UNION ALL SELECT @p, 'Arco floral para ceremonia', NULL, 6800, 'pieza' UNION ALL SELECT @p, 'Decoración completa salón', 'Hasta 20 mesas', 22000, 'evento') s WHERE @nuevo > 0;
SET @prov6 := @p;

-- Pastelería Dulce Encanto
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Luisa Campos', 'pedidos@dulceencanto.example.com', @hash, '4495551007', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'pedidos@dulceencanto.example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'Pastelería Dulce Encanto', 'pasteleria', 'Pasteles personalizados y mesas de postres. Pruebas de sabor sin costo.', '4495551007', '4495551007', 'pedidos@dulceencanto.example.com', 'Av. Héroe de Nacozari 980, Aguascalientes', 21.87201, -102.28564, 1, NULL);
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'Pastel 3 pisos (120 rebanadas)', NULL, 3900, 'pieza' UNION ALL SELECT @p, 'Mesa de postres', 'Para 100 personas', 5200, 'evento') s WHERE @nuevo > 0;
SET @prov7 := @p;

-- Salón Jardín Primavera
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Esteban Flores', 'reservas@jardinprimavera.example.com', @hash, '4495551008', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'reservas@jardinprimavera.example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'Salón Jardín Primavera', 'lugar', 'Salón con jardín para 180 personas, ideal para XV años y bodas pequeñas.', '4495551008', '4495551008', 'reservas@jardinprimavera.example.com', 'Av. Siglo XXI 4500, Aguascalientes', 21.90124, -102.27583, 1, NULL);
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'Renta 8 horas', 'Salón, jardín y mobiliario', 30000, 'evento') s WHERE @nuevo > 0;
SET @prov8 := @p;

-- Carpas y Mobiliario AGS
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Mario Esparza', 'renta@carpasags.example.com', @hash, '4495551009', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'renta@carpasags.example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'Carpas y Mobiliario AGS', 'mobiliario', 'Renta de carpas, sillas Tiffany, mesas, mantelería y pista de baile.', '4495551009', '4495551009', 'renta@carpasags.example.com', 'Av. Aguascalientes Sur 1500, Aguascalientes', 21.86055, -102.29112, 1, NULL);
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'Silla Tiffany', NULL, 28, 'pieza' UNION ALL SELECT @p, 'Carpa 10x20 m', NULL, 7500, 'pieza' UNION ALL SELECT @p, 'Mesa redonda con mantel', NULL, 120, 'pieza') s WHERE @nuevo > 0;
SET @prov9 := @p;

-- AnimaFest Show
INSERT IGNORE INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES ('Sofía Lara', 'hola@animafest.example.com', @hash, '4495551010', 'emprendedor', 'proveedor', NOW(), '2026-10-25');
SET @u := (SELECT id FROM usuarios WHERE email = 'hola@animafest.example.com' COLLATE utf8mb4_unicode_ci);
INSERT IGNORE INTO perfiles_proveedor (usuario_id, nombre_negocio, categoria, descripcion, telefono, whatsapp, email, direccion, lat, lng, publicado, destacado_hasta) VALUES (@u, 'AnimaFest Show', 'animacion', 'Animadores, batucada, cabezones y show de luces para fiestas.', '4495551010', '4495551010', 'hola@animafest.example.com', 'Calle Madero 501, Aguascalientes', 21.88267, -102.29309, 1, NULL);
SET @nuevo := ROW_COUNT();
SET @p := (SELECT id FROM perfiles_proveedor WHERE usuario_id = @u);
INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) SELECT * FROM (SELECT @p, 'Batucada 1 hora', NULL, 4800, 'evento' UNION ALL SELECT @p, 'Hora loca', NULL, 3500, 'evento') s WHERE @nuevo > 0;
SET @prov10 := @p;

-- Rango de precios de cada perfil (se usa para filtrar por precio)
UPDATE perfiles_proveedor p
   SET precio_desde = (SELECT MIN(precio) FROM servicios_proveedor WHERE perfil_id = p.id),
       precio_hasta = (SELECT MAX(precio) FROM servicios_proveedor WHERE perfil_id = p.id);

-- Organizadores que ya contrataron y dejaron reseña (solo se puede reseñar después de pedir cotización)
INSERT IGNORE INTO usuarios (nombre, email, password_hash, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version) VALUES
('Paola Méndez', 'paola.mendez@example.com', @hash, 'independiente', 'organizador', NOW(), '2026-10-25'),
('Carlos Ibarra', 'carlos.ibarra@example.com', @hash, 'personal', 'organizador', NOW(), '2026-10-25'),
('Lucía Herrera', 'lucia.herrera@example.com', @hash, 'empresa', 'organizador', NOW(), '2026-10-25');
SET @r1 := (SELECT id FROM usuarios WHERE email = 'paola.mendez@example.com' COLLATE utf8mb4_unicode_ci);
SET @r2 := (SELECT id FROM usuarios WHERE email = 'carlos.ibarra@example.com' COLLATE utf8mb4_unicode_ci);
SET @r3 := (SELECT id FROM usuarios WHERE email = 'lucia.herrera@example.com' COLLATE utf8mb4_unicode_ci);

INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov1, @r1, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 21 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov1), DATE_SUB(NOW(), INTERVAL 41 DAY), DATE_SUB(NOW(), INTERVAL 42 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov1 AND usuario_id = @r1);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov1, @r1, 5, 'Excelente trabajo en la boda de mi clienta, las fotos llegaron antes de lo prometido.', DATE_SUB(NOW(), INTERVAL 31 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov1, @r2, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 21 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov1), DATE_SUB(NOW(), INTERVAL 41 DAY), DATE_SUB(NOW(), INTERVAL 42 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov1 AND usuario_id = @r2);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov1, @r2, 5, 'Muy profesional y puntual.', DATE_SUB(NOW(), INTERVAL 31 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov1, @r3, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 21 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov1), DATE_SUB(NOW(), INTERVAL 41 DAY), DATE_SUB(NOW(), INTERVAL 42 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov1 AND usuario_id = @r3);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov1, @r3, 4, 'Buenas fotos, el video tardó un poco más.', DATE_SUB(NOW(), INTERVAL 31 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov2, @r1, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 22 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov2), DATE_SUB(NOW(), INTERVAL 42 DAY), DATE_SUB(NOW(), INTERVAL 43 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov2 AND usuario_id = @r1);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov2, @r1, 5, 'La comida riquísima y el servicio impecable.', DATE_SUB(NOW(), INTERVAL 32 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov2, @r3, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 22 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov2), DATE_SUB(NOW(), INTERVAL 42 DAY), DATE_SUB(NOW(), INTERVAL 43 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov2 AND usuario_id = @r3);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov2, @r3, 4, 'Buen precio por persona.', DATE_SUB(NOW(), INTERVAL 32 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov3, @r2, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 23 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov3), DATE_SUB(NOW(), INTERVAL 43 DAY), DATE_SUB(NOW(), INTERVAL 44 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov3 AND usuario_id = @r2);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov3, @r2, 5, 'El lugar es hermoso, ideal para fotos.', DATE_SUB(NOW(), INTERVAL 33 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov3, @r1, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 23 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov3), DATE_SUB(NOW(), INTERVAL 43 DAY), DATE_SUB(NOW(), INTERVAL 44 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov3 AND usuario_id = @r1);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov3, @r1, 4, NULL, DATE_SUB(NOW(), INTERVAL 33 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov4, @r2, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 24 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov4), DATE_SUB(NOW(), INTERVAL 44 DAY), DATE_SUB(NOW(), INTERVAL 45 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov4 AND usuario_id = @r2);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov4, @r2, 4, 'Pusieron a bailar a todos.', DATE_SUB(NOW(), INTERVAL 34 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov5, @r3, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 25 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov5), DATE_SUB(NOW(), INTERVAL 45 DAY), DATE_SUB(NOW(), INTERVAL 46 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov5 AND usuario_id = @r3);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov5, @r3, 5, 'El DJ leyó perfecto al público.', DATE_SUB(NOW(), INTERVAL 35 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov5, @r1, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 25 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov5), DATE_SUB(NOW(), INTERVAL 45 DAY), DATE_SUB(NOW(), INTERVAL 46 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov5 AND usuario_id = @r1);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov5, @r1, 4, NULL, DATE_SUB(NOW(), INTERVAL 35 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov6, @r1, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 26 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov6), DATE_SUB(NOW(), INTERVAL 46 DAY), DATE_SUB(NOW(), INTERVAL 47 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov6 AND usuario_id = @r1);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov6, @r1, 5, 'Los centros de mesa quedaron como en la foto.', DATE_SUB(NOW(), INTERVAL 36 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov7, @r2, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 27 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov7), DATE_SUB(NOW(), INTERVAL 47 DAY), DATE_SUB(NOW(), INTERVAL 48 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov7 AND usuario_id = @r2);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov7, @r2, 3, 'Rico pastel pero llegó tarde.', DATE_SUB(NOW(), INTERVAL 37 DAY));
INSERT INTO solicitudes (perfil_id, organizador_id, mensaje, fecha_evento, estado, respuesta, monto_cotizado, respondido_en, creado_en) SELECT @prov9, @r3, 'Cotización para evento', DATE_SUB(CURDATE(), INTERVAL 29 DAY), 'aceptada', 'Con gusto, aquí está la cotización.', (SELECT precio_desde FROM perfiles_proveedor WHERE id = @prov9), DATE_SUB(NOW(), INTERVAL 49 DAY), DATE_SUB(NOW(), INTERVAL 50 DAY) FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM resenas WHERE perfil_id = @prov9 AND usuario_id = @r3);
INSERT IGNORE INTO resenas (perfil_id, usuario_id, calificacion, comentario, creado_en) VALUES (@prov9, @r3, 4, 'Las sillas en muy buen estado.', DATE_SUB(NOW(), INTERVAL 39 DAY));

-- Cotizaciones del organizador de prueba en distintos estados (para ver "Mis cotizaciones")
SET @boda := (SELECT id FROM eventos WHERE usuario_id = @uid AND nombre = 'Boda Sofía y Daniel' ORDER BY id DESC LIMIT 1);
SET @xv := (SELECT id FROM eventos WHERE usuario_id = @uid AND nombre = 'XV años de Valeria' ORDER BY id DESC LIMIT 1);
INSERT INTO solicitudes (perfil_id, organizador_id, evento_id, mensaje, fecha_evento, invitados_aprox, presupuesto_aprox, estado, respuesta, monto_cotizado, respondido_en) VALUES
(@prov5, @uid, @xv, 'Hola, ¿tienen disponible la fecha? Buscamos DJ con pista iluminada para 120 invitados.', (SELECT fecha FROM eventos WHERE id = @xv), 120, 12000, 'respondida',
 'Sí tenemos la fecha libre. Te ofrezco DJ 5 horas + pista iluminada 5x5 con 10% de descuento.', 10800, NOW()),
(@prov7, @uid, @boda, 'Necesito pastel de 3 pisos y mesa de postres para 150 personas.', (SELECT fecha FROM eventos WHERE id = @boda), 150, 9000, 'enviada', NULL, NULL, NULL),
(@prov1, @uid, @boda, '¿Qué incluye el paquete de boda? Nos interesa también el video.', (SELECT fecha FROM eventos WHERE id = @boda), 150, 20000, 'respondida',
 'El paquete boda incluye 2 fotógrafos, 8 horas y álbum. Con video resumen queda en $19,000.', 19000, NOW());

-- Visitas a los perfiles en los últimos meses (para la gráfica del panel del proveedor)
INSERT IGNORE INTO visitas_perfil (perfil_id, visitante_id, fecha)
SELECT p.id, u.id, DATE_SUB(CURDATE(), INTERVAL n.d DAY)
  FROM perfiles_proveedor p
  JOIN usuarios u ON u.rol = 'organizador'
  JOIN (SELECT 1 d UNION ALL SELECT 4 UNION ALL SELECT 9 UNION ALL SELECT 17 UNION ALL SELECT 26 UNION ALL SELECT 38
        UNION ALL SELECT 47 UNION ALL SELECT 63 UNION ALL SELECT 75 UNION ALL SELECT 96 UNION ALL SELECT 118 UNION ALL SELECT 140) n
 WHERE p.publicado = 1 AND (p.id + u.id + n.d) % 3 <> 0;

-- Los proveedores de los eventos de prueba que también están en el directorio quedan ligados a su perfil
UPDATE proveedores pr JOIN perfiles_proveedor pp ON pp.nombre_negocio = pr.nombre
   SET pr.perfil_id = pp.id WHERE pr.perfil_id IS NULL;


-- =====================================================
-- Vigencia de los enlaces nuevos: hasta el día siguiente a cada evento
-- =====================================================
UPDATE invitados i JOIN eventos e ON e.id = i.evento_id
   SET i.token_expira_en = CONCAT(DATE_ADD(e.fecha, INTERVAL 1 DAY), ' 23:59:59')
 WHERE i.token_expira_en IS NULL;

SELECT 'Datos de prueba agregados' AS resultado,
       (SELECT COUNT(*) FROM eventos WHERE usuario_id = @uid) AS eventos_del_usuario,
       (SELECT COUNT(*) FROM perfiles_proveedor WHERE publicado = 1) AS proveedores_en_directorio;
