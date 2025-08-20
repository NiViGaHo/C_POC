import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/react-app/index.css";
import App from "@/react-app/App.tsx";

// Start MSW in test mode
async function startMockServiceWorker() {
  if (import.meta.env.VITE_TEST_MODE === 'true') {
    const { worker } = await import('./mocks/browser');
    
    await worker.start({
      onUnhandledRequest: 'bypass', // Allow real requests for unhandled routes
      serviceWorker: {
        url: '/mockServiceWorker.js',
      },
    });
    
    console.log('🚀 MSW started for test mode');
  }
}

// Initialize MSW before rendering the app
startMockServiceWorker().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}).catch((error) => {
  console.error('Failed to start MSW:', error);
  // Still render the app even if MSW fails
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
