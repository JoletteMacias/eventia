export type TipoCuenta = 'independiente' | 'emprendedor' | 'empresa' | 'personal';

export type Rol = 'organizador' | 'proveedor';

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  telefono: string | null;
  tipo_cuenta: TipoCuenta;
  rol: Rol;
}

export interface SesionRespuesta {
  token: string;
  /** Fecha ISO en que vence el JWT (8 horas) */
  expira_en: string;
  usuario: Usuario;
}

export interface Ubicacion {
  lugar: string;
  lat: number | null;
  lng: number | null;
  /** Id del lugar en Geoapify (si se eligió de las sugerencias) */
  place_id?: string | null;
}

/** Pronóstico de OpenWeather para el día del evento (lo calcula la API PHP) */
export interface Clima {
  disponible: boolean;
  motivo?: string;
  faltan_dias?: number;
  fecha?: string;
  hora_pronostico?: string;
  temperatura?: number;
  sensacion?: number;
  minima?: number;
  maxima?: number;
  descripcion?: string;
  icono?: string;
  icono_url?: string;
  prob_lluvia?: number;
  prob_lluvia_dia?: number;
  humedad?: number;
  viento_kmh?: number;
  ciudad?: string;
  consejo?: string;
  /** true si el evento no tiene punto en el mapa y se usó la ciudad por defecto */
  aproximado?: boolean;
}

/** Estado de las APIs de terceros y servicios en la nube */
export interface EstadoIntegracion {
  servicio: string;
  tipo: 'api' | 'nube';
  activo: boolean | null;
  detalle: string;
}

export type TipoEvento = 'social' | 'academico' | 'empresarial' | 'otro';
export type EstadoEvento = 'planeacion' | 'confirmado' | 'realizado' | 'cancelado';

export interface Evento {
  id: number;
  usuario_id: number;
  nombre: string;
  tipo: TipoEvento;
  descripcion: string | null;
  fecha: string;
  hora: string | null;
  lugar: string | null;
  lat: number | null;
  lng: number | null;
  place_id?: string | null;
  imagen_url: string | null;
  presupuesto: number;
  estado: EstadoEvento;
  creado_en: string;
  // Solo en el listado
  total_invitados?: number;
  confirmados?: number;
  gastado?: number;
  tareas_pendientes?: number;
  // Solo en el detalle
  resumen?: ResumenEvento;
  conflictos?: { id: number; nombre: string; hora: string | null }[];
}

export interface ResumenEvento {
  invitados: { total: number; confirmados: number; pendientes: number; rechazados: number; asistentes: number };
  presupuesto: {
    total: number;
    gastado: number;
    pagado: number;
    disponible: number;
    porcentaje: number;
    categorias: { categoria: string; total: number }[];
  };
  tareas: { total: number; completadas: number; vencidas: number };
  proveedores: number;
}

export type EstadoInvitado = 'pendiente' | 'confirmado' | 'rechazado';

export interface Invitado {
  id: number;
  evento_id: number;
  nombre: string;
  email: string | null;
  telefono: string | null;
  acompanantes: number;
  estado: EstadoInvitado;
  mensaje: string | null;
  token: string;
  token_expira_en: string | null;
  enlace: string;
  vigente: boolean;
  enviado_en: string | null;
  enviado_por: 'correo' | 'sms' | null;
  respondido_en: string | null;
}

export type EstadoProveedor = 'cotizando' | 'contratado' | 'pagado' | 'cancelado';

export interface Proveedor {
  id: number;
  evento_id: number;
  nombre: string;
  servicio: string;
  contacto: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  perfil_id: number | null;
  costo: number;
  estado: EstadoProveedor;
  notas: string | null;
}

export interface Gasto {
  id: number;
  evento_id: number;
  proveedor_id: number | null;
  concepto: string;
  categoria: string;
  monto: number;
  fecha: string;
  pagado: boolean;
  comprobante_url: string | null;
  comprobante_tipo: string | null;
}

export type Prioridad = 'baja' | 'media' | 'alta';

export interface Tarea {
  id: number;
  evento_id: number;
  titulo: string;
  descripcion: string | null;
  responsable: string | null;
  fecha_limite: string | null;
  prioridad: Prioridad;
  completada: boolean;
}

export interface Actividad {
  id: number;
  evento_id: number;
  actividad: string;
  descripcion: string | null;
  hora_inicio: string;
  hora_fin: string | null;
  responsable: string | null;
  /** ids de actividades que se empalman con esta */
  conflictos: number[];
}

export type TipoNotificacion = 'rsvp' | 'tarea' | 'presupuesto' | 'pago' | 'conflicto' | 'evento' | 'solicitud' | 'plan' | 'sistema';

export interface Notificacion {
  id: number;
  evento_id: number | null;
  evento: string | null;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  leida: boolean;
  creado_en: string;
}

export interface InvitacionPublica {
  invitado: {
    nombre: string;
    acompanantes: number;
    estado: EstadoInvitado;
    mensaje: string | null;
    respondido_en: string | null;
  };
  evento: {
    nombre: string;
    tipo: TipoEvento;
    descripcion: string | null;
    fecha: string;
    hora: string | null;
    lugar: string | null;
    lat: number | null;
    lng: number | null;
    place_id?: string | null;
    imagen_url: string | null;
    estado: EstadoEvento;
    organizador: string;
    cronograma: { actividad: string; hora_inicio: string; hora_fin: string | null }[];
  };
  vigente_hasta: string | null;
  /** Solo llega cuando OpenWeather ya tiene pronóstico (5 días antes) */
  clima?: Clima | null;
}

export interface EnlacesCalendario {
  evento: string;
  actividades: { id: number; url: string }[];
}

export interface ResultadoEnvio {
  enviados: number;
  fallidos: { id: number; nombre: string; error: string }[];
  simulado: boolean;
}

export type ModuloEvento = 'invitados' | 'proveedores' | 'gastos' | 'tareas' | 'cronograma';

export const ETIQUETAS = {
  tipoEvento: { social: 'Social', academico: 'Académico', empresarial: 'Empresarial', otro: 'Otro' } as Record<TipoEvento, string>,
  estadoEvento: { planeacion: 'En planeación', confirmado: 'Confirmado', realizado: 'Realizado', cancelado: 'Cancelado' } as Record<EstadoEvento, string>,
  estadoInvitado: { pendiente: 'Pendiente', confirmado: 'Confirmado', rechazado: 'No asistirá' } as Record<EstadoInvitado, string>,
  estadoProveedor: { cotizando: 'Cotizando', contratado: 'Contratado', pagado: 'Pagado', cancelado: 'Cancelado' } as Record<EstadoProveedor, string>,
  prioridad: { baja: 'Baja', media: 'Media', alta: 'Alta' } as Record<Prioridad, string>,
  tipoCuenta: { independiente: 'Organizador independiente', emprendedor: 'Emprendedor', empresa: 'Pequeña empresa', personal: 'Uso personal' } as Record<TipoCuenta, string>,
};

// ---------- Directorio de proveedores ----------

export type CategoriaProveedor = 'lugar' | 'comida' | 'fotografia' | 'musica' | 'decoracion' | 'pasteleria' | 'mobiliario' | 'animacion' | 'otro';
export type UnidadServicio = 'evento' | 'persona' | 'hora' | 'pieza';

export interface ServicioProveedor {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: number;
  unidad: UnidadServicio;
}

export interface Resena {
  id: number;
  calificacion: number;
  comentario: string | null;
  autor: string;
  creado_en: string;
}

export interface PerfilProveedor {
  id: number;
  nombre_negocio: string;
  categoria: CategoriaProveedor;
  categoria_nombre: string;
  descripcion: string | null;
  telefono?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  sitio_web: string | null;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  precio_desde: number | null;
  precio_hasta: number | null;
  /** Unidad del servicio más barato (evento, persona, hora, pieza) */
  unidad_desde?: UnidadServicio | null;
  foto_url: string | null;
  /** Logo del negocio (Cloudinary) */
  logo_url?: string | null;
  place_id?: string | null;
  publicado: boolean;
  destacado: boolean;
  destacado_hasta?: string | null;
  promedio: number | null;
  num_resenas: number;
  distancia_km?: number | null;
  // Solo en el perfil completo
  servicios?: ServicioProveedor[];
  fotos?: { id: number; url: string }[];
  resenas?: Resena[];
  puede_resenar?: boolean;
  mi_resena?: { calificacion: number; comentario: string | null } | null;
}

export type EstadoSolicitud = 'enviada' | 'respondida' | 'aceptada' | 'rechazada' | 'cancelada';

export interface Solicitud {
  id: number;
  perfil_id: number;
  evento_id: number | null;
  evento: string | null;
  mensaje: string;
  fecha_evento: string | null;
  invitados_aprox: number | null;
  presupuesto_aprox: number | null;
  estado: EstadoSolicitud;
  respuesta: string | null;
  monto_cotizado: number | null;
  respondido_en: string | null;
  creado_en: string;
  // Vista del organizador
  proveedor?: string;
  categoria_nombre?: string;
  proveedor_telefono?: string | null;
  proveedor_whatsapp?: string | null;
  proveedor_email?: string | null;
  // Vista del proveedor
  organizador?: string;
  organizador_email?: string | null;
  organizador_telefono?: string | null;
  evento_lugar?: string | null;
}

export interface EstadisticasProveedor {
  visitas_mes: number;
  solicitudes_mes: number;
  aceptadas_mes: number;
  pendientes: number;
  promedio: number | null;
  num_resenas: number;
  ultimos_meses: { mes: string; visitas: number; solicitudes: number }[];
}

export interface PlanProveedor {
  precio: number;
  moneda: string;
  dias: number;
  activo: boolean;
  destacado_hasta: string | null;
  metodo: 'stripe' | 'simulado';
  pagos: { id: number; monto: number; metodo: string; estado: string; periodo_inicio: string | null; periodo_fin: string | null; creado_en: string }[];
}

export const CATEGORIAS: { valor: CategoriaProveedor; nombre: string; icono: string }[] = [
  { valor: 'lugar', nombre: 'Salones y lugares', icono: 'business-outline' },
  { valor: 'comida', nombre: 'Banquetes y comida', icono: 'restaurant-outline' },
  { valor: 'fotografia', nombre: 'Fotografía y video', icono: 'camera-outline' },
  { valor: 'musica', nombre: 'Música y DJ', icono: 'musical-notes-outline' },
  { valor: 'decoracion', nombre: 'Decoración y flores', icono: 'flower-outline' },
  { valor: 'pasteleria', nombre: 'Pasteles y postres', icono: 'ice-cream-outline' },
  { valor: 'mobiliario', nombre: 'Mobiliario y carpas', icono: 'cube-outline' },
  { valor: 'animacion', nombre: 'Animación', icono: 'happy-outline' },
  { valor: 'otro', nombre: 'Otros servicios', icono: 'apps-outline' },
];

export const ETIQUETAS_DIRECTORIO = {
  unidad: { evento: 'por evento', persona: 'por persona', hora: 'por hora', pieza: 'por pieza' } as Record<UnidadServicio, string>,
  estadoSolicitud: {
    enviada: 'Esperando respuesta', respondida: 'Cotización recibida', aceptada: 'Aceptada', rechazada: 'No aceptada', cancelada: 'Cancelada',
  } as Record<EstadoSolicitud, string>,
};
