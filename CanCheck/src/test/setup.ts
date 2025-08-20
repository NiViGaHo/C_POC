import { vi } from 'vitest';

// Mock the Mocha users service
vi.mock('@getmocha/users-service/react', () => ({
  useAuth: () => ({
    user: { id: 'test-user', email: 'test@example.com' },
    isPending: false,
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// Mock fetch for API calls
global.fetch = vi.fn();

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: vi.fn(() => Promise.resolve()),
  },
});

// Mock console methods to reduce test noise
global.console = {
  ...console,
  log: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};
