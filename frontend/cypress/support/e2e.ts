// Comandos compartidos de Cypress para Eventia
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      escribirIon(selector: string, texto: string): Chainable<void>;
      tokenApi(): Chainable<string>;
    }
  }
}

/** Escribe en un <ion-input> (el input real está dentro del componente) */
Cypress.Commands.add('escribirIon', (selector: string, texto: string) => {
  cy.get(`${selector} input`).first().clear({ force: true }).type(texto, { force: true });
});

/** Inicia sesión directo en la API y devuelve el JWT */
Cypress.Commands.add('tokenApi', () => {
  return cy
    .request('POST', `${Cypress.env('apiUrl')}/auth/login`, { email: Cypress.env('email'), password: Cypress.env('password') })
    .its('body.token');
});

export {};
