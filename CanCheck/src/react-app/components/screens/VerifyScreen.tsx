import React, { useMemo, useState } from 'react';
import { formatISOToDisplay } from '@/react-app/services/format';

export type DateCandidate = {
  id: string;
  iso: string;
  display?: string;
  type?: string;
  confidence?: number;
};

export interface VerifyScreenProps {
  extractedText?: string;
  candidates?: DateCandidate[];
  hasReferenceFormat?: boolean;
  expectedFormat?: string;
  formatMismatch?: boolean;
  loading?: boolean;
  onConfirm: (args: { iso: string; format: string; type: 'production' | 'expiry' | 'can_code' | 'other' | 'manual' }) => Promise<void>;
  onUpsertReferenceFormat?: (format: string) => Promise<void>;
}

// Group candidates by type/source for better UI organization
function groupCandidatesByType(candidates: DateCandidate[]): {
  expiry: DateCandidate[];
  production: DateCandidate[];
  canCodes: DateCandidate[];
  other: DateCandidate[];
} {
  const groups = {
    expiry: [] as DateCandidate[],
    production: [] as DateCandidate[],
    canCodes: [] as DateCandidate[],
    other: [] as DateCandidate[]
  };

  candidates.forEach(candidate => {
    const type = candidate.type || '';
    
    // Group expiry(print) candidates with expiry
    if (type.includes('expiry') || type === 'expiry(print)') {
      groups.expiry.push(candidate);
    } else if (type === 'production') {
      groups.production.push(candidate);
    } else if (type.includes('can') || type === 'can_code') {
      groups.canCodes.push(candidate);
    } else {
      groups.other.push(candidate);
    }
  });

  return groups;
}

export const VerifyScreen: React.FC<VerifyScreenProps> = ({
  extractedText = '',
  candidates = [],
  hasReferenceFormat = false,
  expectedFormat = 'DD.MM.YY',
  formatMismatch = false,
  loading = false,
  onConfirm,
  onUpsertReferenceFormat,
}) => {
  const [selectedId, setSelectedId] = useState<string>(candidates[0]?.id || '');
  const [format, setFormat] = useState<string>(expectedFormat);
  const [manualDate, setManualDate] = useState<string>('');

  const candidateGroups = useMemo(() => groupCandidatesByType(candidates), [candidates]);
  const hasAnyExpiry = useMemo(() => candidateGroups.expiry.length > 0, [candidateGroups]);
  const hasAnyProduction = useMemo(() => candidateGroups.production.length > 0, [candidateGroups]);
  const hasAnyCanCodes = useMemo(() => candidateGroups.canCodes.length > 0, [candidateGroups]);
  const hasAnyOther = useMemo(() => candidateGroups.other.length > 0, [candidateGroups]);

  const selected = useMemo(() => candidates.find(c => c.id === selectedId) || null, [candidates, selectedId]);

  const manualIso = useMemo(() => parseManualToIso(manualDate, format), [manualDate, format]);

  const handleConfirm = async () => {
    const iso = selected ? selected.iso : manualIso;
    const type = selected ? (mapType(selected.type) as any) : 'manual';
    if (!iso) return;
    await onConfirm({ iso, format, type });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {loading ? (
        <div>Loading…</div>
      ) : (
        <div className="space-y-6">
          {/* Grouped candidates display */}
          {candidates.length > 0 ? (
            <div className="space-y-6">
              {/* Expiry section */}
              {hasAnyExpiry && (
                <div>
                  <h2 className="text-sm font-semibold text-gray-600 mb-3">Udløbsdatoer</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {candidateGroups.expiry.map((c) => {
                      const formatted = formatISOToDisplay(c.iso, format);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          className={`text-left p-4 border rounded-lg ${selectedId === c.id ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'}`}
                          onClick={() => setSelectedId(c.id)}
                          data-testid="candidate-card"
                        >
                          <div className="text-sm text-gray-500">ISO: {c.iso}</div>
                          <div className="text-lg font-semibold">{formatted || c.display || c.iso}</div>
                          {typeof c.confidence === 'number' && (
                            <div className="text-xs text-gray-500">Confidence: {c.confidence}%</div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Production section */}
              {hasAnyProduction && (
                <div>
                  <h2 className="text-sm font-semibold text-gray-600 mb-3">Produktionsdatoer</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {candidateGroups.production.map((c) => {
                      const formatted = formatISOToDisplay(c.iso, format);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          className={`text-left p-4 border rounded-lg ${selectedId === c.id ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'}`}
                          onClick={() => setSelectedId(c.id)}
                          data-testid="candidate-card"
                        >
                          <div className="text-sm text-gray-500">ISO: {c.iso}</div>
                          <div className="text-lg font-semibold">{formatted || c.display || c.iso}</div>
                          {typeof c.confidence === 'number' && (
                            <div className="text-xs text-gray-500">Confidence: {c.confidence}%</div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Can Codes section */}
              {hasAnyCanCodes && (
                <div>
                  <h2 className="text-sm font-semibold text-gray-600 mb-3">Dåsekoder</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {candidateGroups.canCodes.map((c) => {
                      const formatted = formatISOToDisplay(c.iso, format);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          className={`text-left p-4 border rounded-lg ${selectedId === c.id ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'}`}
                          onClick={() => setSelectedId(c.id)}
                          data-testid="candidate-card"
                        >
                          <div className="text-sm text-gray-500">ISO: {c.iso}</div>
                          <div className="text-lg font-semibold">{formatted || c.display || c.iso}</div>
                          {typeof c.confidence === 'number' && (
                            <div className="text-xs text-gray-500">Confidence: {c.confidence}%</div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Other section */}
              {hasAnyOther && (
                <div>
                  <h2 className="text-sm font-semibold text-gray-600 mb-3">Andre datoer</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {candidateGroups.other.map((c) => {
                      const formatted = formatISOToDisplay(c.iso, format);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          className={`text-left p-4 border rounded-lg ${selectedId === c.id ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'}`}
                          onClick={() => setSelectedId(c.id)}
                          data-testid="candidate-card"
                        >
                          <div className="text-sm text-gray-500">ISO: {c.iso}</div>
                          <div className="text-lg font-semibold">{formatted || c.display || c.iso}</div>
                          {typeof c.confidence === 'number' && (
                            <div className="text-xs text-gray-500">Confidence: {c.confidence}%</div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 border border-amber-200 bg-amber-50 rounded-lg">
              <div className="font-medium mb-2">Ingen datokandidater fundet</div>
              <div className="space-y-3">
                <input
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  placeholder="Indtast dato (fx 19.08.2025)"
                  className="w-full px-3 py-2 border rounded-md"
                  data-testid="manual-date-input"
                />
                <select
                  className="px-3 py-2 border rounded-md"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  data-testid="format-selector"
                >
                  <option>DD.MM.YY</option>
                  <option>DD.MM.YYYY</option>
                  <option>DD/MM/YYYY</option>
                  <option>YYYY-MM-DD</option>
                </select>
                <div className="text-sm text-gray-600">
                  <div>ISO: {manualIso || '-'}</div>
                  <div>Formatted: {manualIso ? formatISOToDisplay(manualIso, format) : '-'}</div>
                </div>
              </div>
            </div>
          )}

          {/* Common format selector for candidate flow too */}
          {candidates.length > 0 && (
            <div className="flex items-center gap-3">
              <label className="text-sm text-gray-600">Format</label>
              <select
                className="px-3 py-2 border rounded-md"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                data-testid="format-selector"
              >
                <option>DD.MM.YY</option>
                <option>DD.MM.YYYY</option>
                <option>DD/MM/YYYY</option>
                <option>YYYY-MM-DD</option>
              </select>
              {hasReferenceFormat && (
                <button
                  type="button"
                  className="ml-auto px-3 py-2 border rounded-md"
                  onClick={async () => { if (onUpsertReferenceFormat) await onUpsertReferenceFormat(format); }}
                  data-testid="prepare-format-change-button"
                >
                  Gem som standard
                </button>
              )}
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              className="px-4 py-2 bg-blue-600 text-white rounded-md"
              onClick={handleConfirm}
              data-testid="confirm-date-button"
            >
              Bekræft
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

function parseManualToIso(value: string, fmt: string): string {
  try {
    const parts = value.trim().split(/[\.\/-]/);
    if (fmt === 'YYYY-MM-DD' && parts.length === 3) {
      const [y, m, d] = parts; return `${y.padStart(4,'0')}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
    }
    if ((fmt === 'DD.MM.YY' || fmt === 'DD.MM.YYYY') && parts.length === 3) {
      let [d, m, y] = parts;
      if (fmt === 'DD.MM.YY' && y.length === 2) {
        const n = parseInt(y, 10);
        y = (n > 50 ? 1900 + n : 2000 + n).toString();
      }
      return `${y.padStart(4,'0')}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
    }
    if (fmt === 'DD/MM/YYYY' && parts.length === 3) {
      const [d, m, y] = parts; return `${y.padStart(4,'0')}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
    }
  } catch {}
  return '';
}

function mapType(type?: string): 'production' | 'expiry' | 'can_code' | 'other' {
  if (!type) return 'other';
  if (type.includes('can')) return 'can_code';
  if (type.includes('expiry')) return 'expiry';
  if (type.includes('production')) return 'production';
  return 'other';
}

export { toast } from '@/hooks/use-toast';



