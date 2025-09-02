// Minimal ambient declarations for worker imports (CI-safe)
declare module '*?worker' {
  const WorkerConstructor: {
    new (): Worker;
  };
  export default WorkerConstructor;
}

declare module 'worker:*' {
  const WorkerConstructor: {
    new (): Worker;
  };
  export default WorkerConstructor;
}

// You can add specific global types here if needed.