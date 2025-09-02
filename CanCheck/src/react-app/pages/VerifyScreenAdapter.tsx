import { useState, useMemo, useEffect } from 'react';
import { useParams } from 'react-router';
import { VerifyScreen } from '@/react-app/components/screens/VerifyScreen';
import { detectFormatHint } from '@/react-app/utils/dateExtraction';
import { formatISOToDisplay } from '@/react-app/services/format';

type Candidate = {
  id: string;
  iso: string;
  display: string;
  type: 'production' | 'expiry' | 'can' | 'other' | 'can_code';
  score: number;
  format?: string;
  time?: string;
  batch?: string;
}

interface Props {
  extractedText: string;
  candidates: Candidate[];
  referenceFormat: string | null;
  onUpsertReferenceFormat: (fmt: string) => Promise<void>;
  onVerify: (payload: { iso: string; format: string; type: string }) => Promise<void>;
}

export default function VerifyScreenAdapter({
  extractedText,
  candidates,
  referenceFormat,
  onUpsertReferenceFormat,
  onVerify,
}: Props) {
  const { id } = useParams<{ id: string }>();

  const initialFormat = useMemo(() => detectFormatHint(extractedText) || referenceFormat || 'DD.MM.YY', [extractedText, referenceFormat]);
  const [selectedFormat, setSelectedFormat] = useState<string>(initialFormat);
  const [selectedId, setSelectedId] = useState<string>('');
  const [manualDate, setManualDate] = useState<string>('');

  const uiCandidates = useMemo(() => {
    return candidates.map((c) => ({
      id: c.id,
      iso: c.iso,
      display: c.display,
      type: (c.type === 'can' ? 'can_code' : (c.type as any)),
      confidence: Math.round(c.score * 100),
    }));
  }, [candidates]);

  // Auto-select the best candidate for can scans (prefer explicit E/P letters)
  const initialSelectedId = useMemo(() => {
    if (candidates.length === 0) return '';
    
    // For can scans, prefer candidates with explicit letters and higher scores
    const sortedCandidates = [...candidates].sort((a, b) => {
      // First, prefer candidates with higher scores (which already include explicit letter bonus)
      return b.score - a.score;
    });
    
    return sortedCandidates[0].id;
  }, [candidates]);

  // Set initial selected ID when candidates change
  useEffect(() => {
    if (!selectedId && initialSelectedId) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId, selectedId]);

  const selected = candidates.find(c => c.id === selectedId) || null;

  // Navigation is handled by parent (Verify.tsx)

  const handlePrepareFormatChange = async () => {
    // Same confirmation modal responsibility lives inside VerifyScreen;
    // we treat it as a no-op on adapter and rely on handleConfirm sequencing
  };

  return (
    <VerifyScreen
      extractedText={extractedText}
      candidates={uiCandidates}
      hasReferenceFormat={!!referenceFormat}
      expectedFormat={referenceFormat || selectedFormat}
      formatMismatch={false}
      loading={false}
      onConfirm={async ({ iso, format, type }) => {
        await onVerify({ iso, format, type })
      }}
      onUpsertReferenceFormat={async (format) => {
        await onUpsertReferenceFormat(format)
      }}
    />
  );

  function manualDateToIso(value: string, fmt: string): string {
    // Use existing formatter to normalize display and derive ISO when possible
    try {
      // Verify.tsx uses parse logic; here we just reuse formatDateForDisplay inversely by parsing tokens
      const parts = value.split(/[\/.\-]/);
      if (fmt === 'YYYY-MM-DD' && parts.length === 3) {
        const [y, m, d] = parts; return `${y.padStart(4,'0')}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
      }
      if ((fmt === 'DD.MM.YY' || fmt === 'DD.MM.YYYY') && parts.length === 3) {
        let [d, m, y] = parts; if (fmt === 'DD.MM.YY' && y.length === 2) { const n = parseInt(y,10); y = (n > 50 ? 1900 + n : 2000 + n).toString(); }
        return `${y.padStart(4,'0')}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
      }
      if (fmt === 'DD/MM/YYYY' && parts.length === 3) {
        const [d, m, y] = parts; return `${y.padStart(4,'0')}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
      }
    } catch {}
    return '';
  }
}


