/**
 * Test mode utility for deterministic E2E testing
 */

export const isTestMode = (): boolean => {
  return import.meta?.env?.VITE_TEST_MODE === 'true';
};

export const getMockOcrText = (): string | null => {
  if (!isTestMode()) {
    return null;
  }
  
  // Check for mock OCR text from window global
  return (window as any).__MOCK_OCR_TEXT__ || null;
};

export const setTestFlag = (flag: string, value: any): void => {
  if (!isTestMode()) {
    return;
  }
  
  (window as any)[flag] = value;
};

export const getTestFlag = (flag: string): any => {
  if (!isTestMode()) {
    return undefined;
  }
  
  return (window as any)[flag];
};
