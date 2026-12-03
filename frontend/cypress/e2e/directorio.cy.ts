// Historias 3, 4 y 5 de la ficha: buscar proveedor, ver perfil y pedir cotización.
// Requiere database/datos_prueba.sql (directorio con proveedores de ejemplo).
describe('Eventia: directorio de proveedores', () => {
  const entrar = (email: string) => {
    cy.visit('/#/login');
    cy.escribirIon('ion-input[formcontrolname="email"]', email);
    cy.escribirIon('ion-input[formcontrolname="password"]', 'demo1234');
    cy.contains('ion-button', 'Entrar').click();
  };

  it('el organizador filtra por servicio, abre un perfil y pide cotización', () => {
    entrar(Cypress.env('email'));
    cy.url().should('include', '/eventos');
    cy.visit('/#/directorio');
    cy.contains('button.cat', 'Fotografía').click();
    cy.get('a.proveedor').first().should('contain.text', 'Destacado').click();
    cy.contains('Servicios y precios').should('be.visible');
    cy.contains('ion-button', 'Pedir cotización').click();
    cy.get('ion-modal ion-textarea[formcontrolname="mensaje"] textarea').type('Necesito fotos para una graduación de 3 horas', { force: true });
    cy.get('ion-modal').contains('ion-button', 'Enviar').click();
    cy.contains('Solicitud enviada').should('be.visible');
  });

  it('el proveedor ve la solicitud en su panel y la responde', () => {
    entrar('proveedor@eventia.com');
    cy.url().should('include', '/proveedor');
    cy.contains('ion-segment-button', 'Solicitudes').click();
    cy.contains('ion-button', 'Responder').first().click();
    cy.get('ion-modal ion-input input').first().type('4800', { force: true });
    cy.get('ion-modal ion-textarea textarea').type('Tengo la fecha libre, incluye 150 fotos editadas.', { force: true });
    cy.get('ion-modal').contains('ion-button', 'Enviar').click();
    cy.contains('Cotización enviada').should('be.visible');
  });

  it('el proveedor no puede abrir las pantallas del organizador', () => {
    entrar('proveedor@eventia.com');
    cy.visit('/#/eventos');
    cy.url().should('include', '/proveedor');
  });
});
