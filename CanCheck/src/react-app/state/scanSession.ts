import { create } from 'zustand';

export interface ScanCandidate {
  iso: string;
  display: string;
  score: number;
  type: "can" | "production" | "expiry(calc)" | "other";
  snippet: string;
  format?: string;
  source?: string;
  time?: string;
  batch?: string;
}

export interface SelectedDate {
  iso: string;
  format: string;
  type: string;
  time?: string;
  batch?: string;
}

export interface ScanSessionState {
  imageUrl: string | null;
  ocrText: string | null;
  ocrConfidence: number | null;
  candidates: ScanCandidate[];
  selected: SelectedDate | null;
  scanId: number | null;
  scanType: 'document' | 'can' | null;
  processingStartTime: number | null;
  processingEndTime: number | null;
  ocrMode: 'sheet' | 'stamp' | null;
}

export interface ScanSessionActions {
  setImageUrl: (url: string | null) => void;
  setOcrResult: (text: string, confidence: number) => void;
  setCandidates: (candidates: ScanCandidate[]) => void;
  setSelected: (selected: SelectedDate | null) => void;
  setScanId: (scanId: number | null) => void;
  setScanType: (scanType: 'document' | 'can' | null) => void;
  setProcessingTimes: (startTime: number, endTime?: number) => void;
  setOcrMode: (mode: 'sheet' | 'stamp' | null) => void;
  set: (patch: Partial<ScanSessionState>) => void;
  reset: () => void;
}

export type ScanSessionStore = ScanSessionState & ScanSessionActions;

const initialState: ScanSessionState = {
  imageUrl: null,
  ocrText: null,
  ocrConfidence: null,
  candidates: [],
  selected: null,
  scanId: null,
  scanType: null,
  processingStartTime: null,
  processingEndTime: null,
  ocrMode: null,
};

export const useScanSession = create<ScanSessionStore>((set) => ({
  ...initialState,
  
  setImageUrl: (imageUrl) => set({ imageUrl }),
  
  setOcrResult: (ocrText, ocrConfidence) => set({ 
    ocrText, 
    ocrConfidence: ocrConfidence / 100 // Normalize to 0-1 if needed
  }),
  
  setCandidates: (candidates) => set({ candidates }),
  
  setSelected: (selected) => set({ selected }),
  
  setScanId: (scanId) => set({ scanId }),
  
  setScanType: (scanType) => set({ scanType }),
  
  setProcessingTimes: (startTime, endTime) => set({ 
    processingStartTime: startTime, 
    processingEndTime: endTime || Date.now() 
  }),
  
  setOcrMode: (ocrMode) => set({ ocrMode }),
  
  set: (patch) => set((state) => ({ ...state, ...patch })),
  
  reset: () => set(initialState),
}));

// Helper function to convert DateCandidate to ScanCandidate
export function convertDateCandidateToScanCandidate(candidate: any): ScanCandidate {
  // New DateCandidate interface already has the correct type field
  return {
    iso: candidate.iso,
    display: candidate.display,
    score: candidate.score,
    type: candidate.type, // Use the type directly from the new interface
    snippet: candidate.snippet || '',
    format: candidate.format,
    source: candidate.source,
    time: candidate.time,
    batch: candidate.batch,
  };
}
