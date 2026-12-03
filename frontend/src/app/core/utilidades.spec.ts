import {
  alertaPresupuesto, diasHasta, intervalo, minutos, porcentajePresupuesto, seEmpalman, telefonoWhatsapp, totales,
  urlComoLlegar,
  urlMapaGrande,
} from './utilidades';

describe('Utilidades: presupuesto', () => {
  const gastos = [
    { monto: 9000, pagado: true },
    { monto: 3500.5, pagado: false },
    { monto: 9000, pagado: false },
  ];

  it('calcula el total gastado, pagado y por pagar', () => {
    expect(totales(gastos)).toEqual({ gastado: 21500.5, pagado: 9000, porPagar: 12500.5 });
  });

  it('total en ceros cuando no hay gastos', () => {
    expect(totales([])).toEqual({ gastado: 0, pagado: 0, porPagar: 0 });
  });

  it('calcula el porcentaje usado del presupuesto', () => {
    expect(porcentajePresupuesto(21500, 45000)).toBe(47.8);
    expect(porcentajePresupuesto(100, 0)).toBe(0);
  });

  it('marca alerta al 90 % y excedido al 100 %', () => {
    expect(alertaPresupuesto(89.9)).toBe('ok');
    expect(alertaPresupuesto(90)).toBe('alerta');
    expect(alertaPresupuesto(100)).toBe('excedido');
    expect(alertaPresupuesto(130)).toBe('excedido');
  });
});

describe('Utilidades: detección de horarios empalmados', () => {
  it('convierte horas a minutos', () => {
    expect(minutos('18:30')).toBe(1110);
    expect(minutos('00:05:00')).toBe(5);
  });

  it('detecta actividades que se empalman', () => {
    expect(seEmpalman({ hora_inicio: '18:00', hora_fin: '19:00' }, { hora_inicio: '18:30', hora_fin: '20:00' })).toBeTrue();
  });

  it('actividades seguidas no se empalman', () => {
    expect(seEmpalman({ hora_inicio: '19:00', hora_fin: '20:00' }, { hora_inicio: '20:00', hora_fin: '21:30' })).toBeFalse();
  });

  it('considera actividades que terminan después de medianoche', () => {
    expect(intervalo({ hora_inicio: '21:30', hora_fin: '01:00' })).toEqual([1290, 1500]);
    expect(seEmpalman({ hora_inicio: '21:30', hora_fin: '01:00' }, { hora_inicio: '23:00', hora_fin: '23:15' })).toBeTrue();
  });

  it('una actividad sin hora de fin es un instante', () => {
    expect(seEmpalman({ hora_inicio: '18:00', hora_fin: '19:00' }, { hora_inicio: '18:15', hora_fin: null })).toBeTrue();
    expect(seEmpalman({ hora_inicio: '18:00', hora_fin: '19:00' }, { hora_inicio: '19:00', hora_fin: null })).toBeFalse();
  });
});

describe('Utilidades: fechas, mapas y contacto', () => {
  it('cuenta los días que faltan para el evento', () => {
    const hoy = new Date(2026, 9, 25);
    expect(diasHasta('2026-10-25', hoy)).toBe(0);
    expect(diasHasta('2026-11-24', hoy)).toBe(30);
    expect(diasHasta('2026-10-20', hoy)).toBe(-5);
  });

  it('arma el enlace "Cómo llegar" con coordenadas o con la dirección', () => {
    expect(urlComoLlegar('Salón', 21.88, -102.29)).toContain('destination=21.88%2C-102.29');
    expect(urlComoLlegar('Salón Las Palmas', null, null)).toContain('destination=Sal%C3%B3n%20Las%20Palmas');
  });

  it('arma el enlace al mapa grande de OpenStreetMap', () => {
    expect(urlMapaGrande(21.9, -102.3)).toBe('https://www.openstreetmap.org/?mlat=21.9&mlon=-102.3#map=17/21.9/-102.3');
    expect(urlMapaGrande(null, null)).toBeNull();
  });

  it('agrega lada 52 a teléfonos mexicanos para WhatsApp', () => {
    expect(telefonoWhatsapp('449 123 4567')).toBe('524491234567');
    expect(telefonoWhatsapp('+1 415 555 0100')).toBe('14155550100');
    expect(telefonoWhatsapp(null)).toBe('');
  });
});
