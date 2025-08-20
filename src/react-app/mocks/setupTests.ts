/**
 * Test setup utility for MSW
 * This file can be imported in test files that need MSW setup
 */

import { beforeAll, afterEach, afterAll } from 'vitest';
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

// Setup MSW server for Node.js environment (unit tests)
export const server = setupServer(...handlers);

// Enable request interception for Node.js tests
beforeAll(() => {
  server.listen({
    onUnhandledRequest: 'bypass',
  });
});

// Reset handlers between tests
afterEach(() => {
  server.resetHandlers();
});

// Clean up after tests
afterAll(() => {
  server.close();
});
