import { useState, useEffect } from 'react';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Loader2, AlertTriangle } from 'lucide-react';
import VerifyScreenAdapter from '@/react-app/pages/VerifyScreenAdapter';
import type { Scan } from '@/shared/types';
import { extractDateFromText, pickBestCandidate, detectFormatHint, type DateCandidate } from '@/react-app/utils/dateExtraction';
import { formatISOToDisplay } from '@/react-app/services/format';
import { toast } from '@/hooks/use-toast';
import { parseCanStamp } from '@/react-app/utils/canCode';
import { useScanSession, convertDateCandidateToScanCandidate } from '@/react-app/state/scanSession';
import { isTestMode, setTestFlag } from '@/react-app/testing/testMode';

// Shared toast wrapper
const showToast = (message: string, type: 'success' | 'error' | 'warning' = 'error') => {
  toast({
    title: message,
    variant: type === 'error' ? 'destructive' : undefined,
  });
};

// Format options as specified
const formatOptions = ['DD.MM.YY', 'DD.MM.YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'];

export default function VerifyPage() {
  const { user, isPending } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [scan, setScan] = useState<Scan | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFormat, setSelectedFormat] = useState('DD.MM.YY');
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  // Use scan session state
  const { 
    ocrText, 
    ocrConfidence, 
    candidates, 
    setCandidates, 
    setSelected 
  } = useScanSession();

  useEffect(() => {
    // In test mode, fake a logged-in user to bypass auth
    if (isTestMode() && !isPending) {
      const mockUser = (window as any).__AUTH_USER__;
      if (!mockUser) {
        navigate('/');
        return;
      }
    } else if (!isPending && !user) {
      navigate('/');
    }
  }, [user, isPending, navigate]);

  useEffect(() => {
    // In test mode, use mock user or actual user
    const currentUser = isTestMode() ? ((window as any).__AUTH_USER__ || user) : user;
    if (currentUser && id) {
      fetchScan();
    }
  }, [user, id]);

  const fetchScan = async () => {
    try {
      setFetchError(null); // Clear any previous errors
      const response = await fetch(`/api/scans/${id}`);
      if (response.ok) {
        const data = await response.json();
        console.log('Fetched scan data:', data);
        setScan(data);
        
        // Use candidates from session state or extract from text if not available
        if (candidates.length === 0 && data.extracted_text) {
          const result = extractDateFromText(data.extracted_text);
          
          // Also try to parse can codes directly
          const canCodeResult = parseCanStamp(data.extracted_text);
          let allCandidates = [...result.candidates];
          
          if (canCodeResult && canCodeResult.dateISO) {
            // Create can code candidate with metadata
            const canCandidate: DateCandidate = {
              id: `can:${canCodeResult.dateISO}`,
              iso: canCodeResult.dateISO,
              display: formatISOToDisplay(canCodeResult.dateISO, 'DD.MM.YY'),
              score: 0.7,
              type: 'can',
              snippet: canCodeResult.raw,
              source: 'can_code',
              format: 'DD.MM.YY',
              // Store can metadata for later use
              time: canCodeResult.time,
              batch: canCodeResult.batch
            };
            
            // Check if this candidate already exists to avoid duplicates
            const existingCandidate = allCandidates.find(c => c.iso === canCodeResult.dateISO && c.source === 'can_code');
            if (!existingCandidate) {
              allCandidates.push(canCandidate);
            }
          }
          
          // Convert and store candidates in session state
          const sessionCandidates = allCandidates.map(convertDateCandidateToScanCandidate);
          setCandidates(sessionCandidates);
          
          // Pick best: prefer can candidates with time/batch for can scans
          // Prefer can candidate with metadata for can documents (selection handled in adapter)

          // Detect format hint and update selected format if still default
          const formatHint = detectFormatHint(data.extracted_text);
          if (formatHint && formatOptions.includes(formatHint)) {
            setSelectedFormat(formatHint);
          }
        }

        // Set test flag when scan is loaded (test mode only)
        if (isTestMode()) {
          setTestFlag('__SCAN_LOADED__', true);
        }
      } else if (response.status === 404) {
        navigate('/dashboard');
      } else {
        const errorText = await response.text();
        console.error('Failed to fetch scan:', response.status, errorText);
        setFetchError(`Failed to load scan: ${response.status} ${errorText}`);
      }
    } catch (error) {
      console.error('Failed to fetch scan:', error);
      setFetchError(`Network error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
      
      // Set test flag even if there was an error (test mode only)
      if (isTestMode()) {
        setTestFlag('__SCAN_LOADED__', true);
      }
    }
  };

  // showToast already defined

  // Adapter-only rendering; UI and selection handled in VerifyScreen + Adapter

  if (isPending || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  // In test mode, use mock user or fall back to actual user
  const currentUser = isTestMode() ? ((window as any).__AUTH_USER__ || user) : user;
  
  if (!currentUser) {
    navigate('/');
    return null;
  }

  // Show error state if fetch failed
  if (fetchError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50">
        <header className="bg-white/90 backdrop-blur-md border-b border-red-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center h-16">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center text-gray-600 hover:text-gray-800 transition-colors mr-4"
              >
                <ArrowLeft className="w-5 h-5 mr-1" />
                Tilbage til Dashboard
              </button>
              <h1 className="text-xl font-semibold text-gray-800">Fejl</h1>
            </div>
          </div>
        </header>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white rounded-xl shadow-lg overflow-hidden" data-testid="error-state">
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-8 h-8 text-red-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Kunne ikke indlæse scan</h2>
              <p className="text-gray-600 mb-6">{fetchError}</p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={fetchScan}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Prøv igen
                </button>
                <button
                  onClick={() => navigate('/dashboard')}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Tilbage til Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const candidateGroups = groupCandidatesByType(candidates || []);
  const hasOcrData = !!(ocrText || scan?.extracted_text);
  const hasAnyCandidates = candidates && candidates.length > 0;

  return (
    <VerifyScreenAdapter
      extractedText={ocrText || scan?.extracted_text || ''}
      candidates={(candidates || []).map(c => ({ id: `session_${c.type}_${c.iso}`, iso: c.iso, display: c.display, type: (c.type as any), score: c.score, format: c.format }))}
      referenceFormat={selectedFormat}
      onUpsertReferenceFormat={async (fmt) => {
        // Upsert team reference format
        try {
          await fetch('/api/reference-date-formats', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date_value: getCurrentDateValue(), date_format: fmt })
          });
        } catch (e) {
          console.warn('Failed to upsert reference format', e);
        }
      }}
      onVerify={async ({ iso, format, type }) => {
        const response = await fetch(`/api/scans/${scan?.id}/verify`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ verified_date: getCurrentDateValue(), verified_format: format })
        });
        if (!response.ok) {
          showToast('Kunne ikke gemme verifikation.', 'error');
        } else {
          navigate('/result');
        }
      }}
    />
  );
}
