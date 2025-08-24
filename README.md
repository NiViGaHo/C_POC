# Carlsberg POC

This app was created using https://getmocha.com.
Need help or want to join the community? Join our [Discord](https://discord.gg/shDEGBSe2d).

## Quickstart

### Option 1: Run from root (workspace)
```bash
npm ci
npm run build
npx playwright install --with-deps
npm run test:unit
npm run test:e2e
```

### Option 2: Run from app folder
```bash
cd CanCheck && npm install && npm run dev
```

## Development Commands

### From root
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run lint` - Run linting
- `npm run typecheck` - Type checking
- `npm run test:unit` - Run unit tests
- `npm run test:e2e` - Run e2e tests
- `npm run playwright:install` - Install Playwright dependencies

### From CanCheck folder
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run test:unit` - Run unit tests with dot reporter
- `npm run test:e2e` - Run e2e tests
