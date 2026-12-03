# Texto para actualizar el Word (Caso de estudio)

Copia estos párrafos en las secciones indicadas para que el documento coincida con la ficha de claridad y con la app.

## Descripción (agregar al final)
Además de las herramientas de planeación, Eventia funciona como una red de proveedores de eventos en Aguascalientes. Los proveedores (fotógrafos, banquetes, salones, música, decoración y otros) crean un perfil con sus servicios, fotos y precios, y pagan un plan de $250 al mes para aparecer destacados. Los organizadores buscan y comparan proveedores por servicio y precio, revisan sus reseñas y piden cotizaciones sin salir de la app; al aceptar una cotización, el proveedor se agrega automáticamente a su evento.

## Objetivos específicos (agregar)
- Ofrecer un directorio de proveedores donde el organizador busque por servicio y precio, vea perfiles y reseñas y pida cotizaciones desde la app.
- Permitir que el proveedor publique su perfil, responda solicitudes, consulte sus visitas y solicitudes del mes y pague su plan mensual.

## 1. Plan del proceso (ajuste a la tabla de sprints)
| Sprint | Ajuste |
|---|---|
| Sprint 1 | Registro con tipo de cuenta (organizador o proveedor) y permisos por rol. |
| Sprint 2 | Perfil del proveedor (servicios, fotos y precios) y directorio con búsqueda por servicio y precio. |
| Sprint 3 | Solicitudes de cotización, respuesta del proveedor y reseñas. |
| Sprint 6 | Cobro del plan de $250 con Stripe y panel de visitas y solicitudes del proveedor. |

## 9. APIs de terceros (agregar fila a la tabla)
| API | Para qué se usa en Eventia | Beneficio |
|---|---|---|
| Stripe API | Cobrar el plan mensual de $250 a los proveedores mediante una página de pago segura (Stripe Checkout) y confirmar el pago con un webhook firmado. | Eventia nunca recibe ni guarda datos de tarjeta, y el plan se activa automáticamente al pagar. |
| Geoapify (Address Autocomplete y Geocoding) + mapas de OpenStreetMap con Leaflet | Elegir el lugar del evento escribiendo el nombre del salón o jardín (autocompletado) y mostrarlo en un mapa en el resumen y en la invitación, con "Cómo llegar". | El invitado llega al lugar exacto sin buscarlo; se evitan direcciones mal escritas. Plan gratuito sin tarjeta (3,000 consultas al día). |
| OpenWeather API | Mostrar el pronóstico del día y la hora del evento en el resumen, en la invitación y en el correo de recordatorio. | El organizador puede prever lluvia o calor (carpas, sombra) y los invitados saben cómo vestirse. |
| Brevo API (correo transaccional) | Enviar desde el backend PHP las invitaciones y los recordatorios con diseño HTML, con registro de entregas y aperturas. | Correos confiables sin depender del cliente de correo del organizador; seguimiento de cada envío. |

## 10. Servicios en la nube (agregar filas)
| Servicio | Para qué se usa en Eventia | Beneficio |
|---|---|---|
| Firebase Cloud Messaging | Notificaciones push en el celular ligadas al módulo de notificaciones (confirmaciones, presupuesto, pagos, tareas, cotizaciones, clima). | El organizador y el proveedor se enteran al momento aunque la app esté cerrada. |
| Cloudinary | Guardar y entregar la foto de portada del evento, el logo y las fotos de los proveedores, ya recortadas y optimizadas. | Imágenes ligeras y rápidas desde una CDN; menos datos móviles y almacenamiento fuera del servidor. |

## 8. Mecanismos de seguridad (agregar filas)
| Mecanismo | Dónde se aplica | Qué protege |
|---|---|---|
| Control de acceso por rol (organizador / proveedor) | Guards de Angular y API | Que cada tipo de cuenta solo use sus pantallas y funciones. |
| Pagos con Stripe Checkout y webhook con firma HMAC | API | Que no se manejen datos de tarjeta y que nadie active un plan sin pagar. |
| Reseñas solo de organizadores que pidieron cotización | API | Reseñas falsas. |
| Contacto del organizador oculto hasta aceptar la cotización y límite de 10 solicitudes por hora | API | Privacidad del organizador y spam a proveedores. |

## 6. Esquema de pruebas (agregar a "Extremo a extremo" y "Seguridad")
- Extremo a extremo: buscar proveedor, pedir cotización, responderla como proveedor y aceptarla.
- Seguridad: un organizador intenta abrir el panel del proveedor, reseñar sin cotización y enviar un webhook de pago sin firma.
- Integración: firma de Cloudinary contra el ejemplo oficial, cuerpo de la petición a Brevo, selección del pronóstico de OpenWeather más cercano a la hora del evento y enlace "Cómo llegar".
- Seguridad de APIs: las claves de OpenWeather, Brevo, Firebase y Cloudinary viven solo en `backend/.env`; la de Geoapify está restringida por origen (dominio/app).
