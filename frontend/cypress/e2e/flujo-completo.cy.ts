// Recorrido completo del documento: crear evento, invitar y confirmar asistencia.
describe('Eventia: crear evento, invitar y confirmar asistencia', () => {
  const nombreEvento = `Evento Cypress ${Date.now()}`;
  let eventoId: number;
  let tokenInvitacion: string;

  it('rechaza una contraseña incorrecta', () => {
    cy.visit('/#/login');
    cy.escribirIon('ion-input[formcontrolname="email"]', Cypress.env('email'));
    cy.escribirIon('ion-input[formcontrolname="password"]', 'incorrecta');
    cy.contains('ion-button', 'Entrar').click();
    cy.contains('Correo o contraseña incorrectos').should('be.visible');
    cy.url().should('include', '/login');
  });

  it('no deja entrar a una pantalla privada sin sesión (Guard)', () => {
    cy.visit('/#/eventos');
    cy.url().should('include', '/login');
  });

  it('inicia sesión y crea un evento desde la app', () => {
    cy.visit('/#/login');
    cy.escribirIon('ion-input[formcontrolname="email"]', Cypress.env('email'));
    cy.escribirIon('ion-input[formcontrolname="password"]', Cypress.env('password'));
    cy.contains('ion-button', 'Entrar').click();
    cy.url().should('include', '/eventos');

    cy.get('ion-fab-button').click();
    cy.escribirIon('ion-input[formcontrolname="nombre"]', nombreEvento);
    cy.get('ion-input[formcontrolname="fecha"] input').type('2026-12-20', { force: true });
    cy.escribirIon('ion-input[formcontrolname="lugar"]', 'Salón de pruebas');
    cy.contains('ion-button', 'Guardar').click();

    cy.url().should('match', /\/eventos\/\d+$/).then((url) => {
      eventoId = Number(url.split('/').pop());
    });
    cy.contains('h1', nombreEvento).should('be.visible');
  });

  it('agrega un invitado (por API) y obtiene su enlace único', () => {
    cy.tokenApi().then((token) => {
      cy.request({
        method: 'POST',
        url: `${Cypress.env('apiUrl')}/eventos/${eventoId}/invitados`,
        headers: { Authorization: `Bearer ${token}` },
        body: { nombre: 'Invitada Cypress', email: 'invitada@prueba.com' },
      }).then((r) => {
        expect(r.status).to.eq(201);
        expect(r.body.vigente).to.eq(true);
        tokenInvitacion = r.body.token;
      });
    });
  });

  it('el invitado abre su invitación sin cuenta y confirma', () => {
    cy.clearAllSessionStorage();
    cy.visit(`/#/invitacion/${tokenInvitacion}`);
    cy.contains(nombreEvento).should('be.visible');
    cy.contains('Invitada Cypress, estás invitado').should('be.visible');
    cy.contains('ion-button', 'Sí asistiré').click();
    cy.contains('¡Asistencia confirmada!').should('be.visible');
  });

  it('el organizador ve la confirmación y la notificación', () => {
    cy.tokenApi().then((token) => {
      cy.request({ url: `${Cypress.env('apiUrl')}/eventos/${eventoId}`, headers: { Authorization: `Bearer ${token}` } })
        .its('body.resumen.invitados.confirmados').should('eq', 1);
      cy.request({ url: `${Cypress.env('apiUrl')}/notificaciones`, headers: { Authorization: `Bearer ${token}` } })
        .its('body').should((lista: { tipo: string; mensaje: string }[]) => {
          expect(lista.some((n) => n.tipo === 'rsvp' && n.mensaje.includes('Invitada Cypress'))).to.eq(true);
        });
      // Limpieza
      cy.request({ method: 'DELETE', url: `${Cypress.env('apiUrl')}/eventos/${eventoId}`, headers: { Authorization: `Bearer ${token}` } });
    });
  });

  it('un enlace inventado no abre ninguna invitación', () => {
    cy.visit(`/#/invitacion/${'0'.repeat(32)}`);
    cy.contains('Invitación no encontrada').should('be.visible');
  });
});
