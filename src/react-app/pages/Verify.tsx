import { useState, useEffect } from 'react';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Edit3, Check, RotateCcw, Calendar, Package, FileText, Loader2, ChevronDown, ChevronRight, AlertTriangle } from 'lucide-react';
import type { Scan } from '@/shared/types';
import { extractDateFromText, pickBestCandidate, formatDateForDisplay, detectFormatHint, type DateCandidate } from '@/react-app/utils/dateExtraction';
import { parseCanCode } from '@/react-app/utils/canCode';
import FormatChangeModal from '@/react-app/components/FormatChangeModal';
import { useScanSession, convertDateCandidateToScanCandidate, type ScanCandidate } from '@/react-app/state/scanSession';
import { isTestMode, setTestFlag } from '@/react-app/testing/testMode';

// Helper to create toast notifications with test-mode friendly durations
const createToast = (message: string, type: 'success' | 'error' | 'warning' = 'error') => {
  const duration = isTestMode() ? 2000 : (type === 'error' ? 4000 : type === 'warning' ? 4000 : 3000);
  
  const toast = document.createElement('div');
  toast.className = `fixed top-4 right-4 px-4 py-2 rounded-lg shadow-lg z-50 text-white ${
    type === 'success' ? 'bg-green-500' : 
    type === 'warning' ? 'bg-amber-500' : 'bg-red-500'
  }`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => document.body.removeChild(toast), duration);
};

// Format options as specified
const formatOptions = ['DD.MM.YY', 'DD.MM.YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'];

export default function VerifyPage() {
  const { user, isPending } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [scan, setScan] = useState<Scan | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [manualDate, setManualDate] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('DD.MM.YY');
  const [showFormatChangeModal, setShowFormatChangeModal] = useState(false);
  const [ocrTextExpanded, setOcrTextExpanded] = useState(false);
  const [manualEntryExpanded, setManualEntryExpanded] = useState(false);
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
          const canCodeResult = parseCanCode(data.extracted_text);
          let allCandidates = [...result.candidates];
          
          if (canCodeResult && canCodeResult.dateISO) {
            // Create can code candidate with metadata
            const canCandidate: DateCandidate = {
              id: `can:${canCodeResult.dateISO}`,
              iso: canCodeResult.dateISO,
              display: formatDateForDisplay(canCodeResult.dateISO, 'DD.MM.YY'),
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
          
          // Pick the best candidate and auto-select from merged list
          const bestMatch = pickBestCandidate(allCandidates);
          if (bestMatch) {
            setSelectedCandidateId(bestMatch.id);
          }

          // Detect format hint and update selected format if still default
          const formatHint = detectFormatHint(data.extracted_text);
          if (formatHint && formatOptions.includes(formatHint)) {
            setSelectedFormat(formatHint);
          }
        } else if (candidates.length > 0) {
          // If candidates are already in session state, auto-select the best one
          const sortedCandidates = [...candidates].sort((a, b) => b.score - a.score);
          if (sortedCandidates.length > 0 && !selectedCandidateId) {
            const bestCandidate = sortedCandidates[0];
            setSelectedCandidateId(`session_${bestCandidate.type}_${bestCandidate.iso}`);
          }
        }

        // Auto-expand manual entry if no candidates found
        if (candidates.length === 0) {
          setManualEntryExpanded(true);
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

  // Show toast message (using helper function)
  const showToast = createToast;

  // Derive selectedCandidate from candidates by ID (with safe fallback)
  const selectedCandidate = candidates?.find(c => 
    selectedCandidateId === `session_${c.type}_${c.iso}` || 
    selectedCandidateId === c.iso + '_' + c.type ||
    selectedCandidateId === c.iso ||
    selectedCandidateId === `can:${c.iso}`
  ) || null;

  const groupCandidatesByType = (candidates: ScanCandidate[] = []) => {
    const groups: Record<string, ScanCandidate[]> = {
      production: [],
      expiry: [],
      can_code: [],
      other: []
    };

    candidates.forEach(candidate => {
      const type = candidate.type || 'other';
      if (type === 'production') {
        groups.production.push(candidate);
      } else if (type === 'expiry(calc)') {
        groups.expiry.push(candidate);
      } else if (type === 'can') {
        groups.can_code.push(candidate);
      } else {
        groups.other.push(candidate);
      }
    });

    return groups;
  };

  const getCurrentDateValue = () => {
    if (selectedCandidate) {
      return selectedCandidate.display;
    }
    return manualDate;
  };

  const parseManualDate = (dateStr: string, format: string): string => {
    if (!dateStr) return '';
    
    try {
      const parts = dateStr.split(/[\/\-\.]/);
      
      switch (format) {
        case 'DD.MM.YY':
        case 'DD.MM.YYYY':
          if (parts.length === 3) {
            const day = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10);
            let year = parseInt(parts[2], 10);
            if (format === 'DD.MM.YY' && year < 100) {
              year += year > 50 ? 1900 : 2000;
            }
            if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
              return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
            }
          }
          break;
        case 'DD/MM/YYYY':
          if (parts.length === 3) {
            const day = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10);
            const year = parseInt(parts[2], 10);
            if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
              return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
            }
          }
          break;
        case 'YYYY-MM-DD':
          if (parts.length === 3) {
            const year = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10);
            const day = parseInt(parts[2], 10);
            if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
              return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
            }
          }
          break;
      }
    } catch {
      // Ignore parse errors
    }
    
    return '';
  };

  const getCurrentISODate = () => {
    if (selectedCandidate) {
      return selectedCandidate.iso;
    }
    
    return parseManualDate(manualDate, selectedFormat);
  };

  const getCurrentType = () => {
    if (selectedCandidate) {
      const type = selectedCandidate.type || 'other';
      if (type === 'production') return 'Production';
      if (type === 'expiry(calc)') return 'Expiry';
      if (type === 'can') return 'Can Code';
      return 'Other';
    }
    return 'Manual';
  };

  const getCurrentFormat = () => {
    if (selectedCandidate) {
      return selectedCandidate.format || selectedFormat;
    }
    return selectedFormat;
  };

  const handleVerify = async () => {
    const dateValue = getCurrentDateValue();
    const isoDate = getCurrentISODate();
    const dateType = getCurrentType();
    
    // Check if we have a valid selection
    if (!dateValue || !isoDate) {
      showToast('Vælg eller indtast en dato.', 'warning');
      return;
    }
    
    // Store selected date in session state with can metadata if available
    const selectedData: any = {
      iso: isoDate,
      format: getCurrentFormat(),
      type: dateType
    };
    
    // Add can metadata if selecting a can candidate
    if (selectedCandidate?.type === 'can') {
      if ((selectedCandidate as any).time) {
        selectedData.time = (selectedCandidate as any).time;
      }
      if ((selectedCandidate as any).batch) {
        selectedData.batch = (selectedCandidate as any).batch;
      }
    }
    
    setSelected(selectedData);
    
    try {
      const response = await fetch(`/api/scans/${scan?.id}/verify`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          verified_date: dateValue,
          verified_format: getCurrentFormat(),
        }),
      });

      if (response.ok) {
        // Navigate to result page instead of dashboard
        navigate('/result');
      } else {
        console.error('Failed to update scan:', response.status, await response.text());
        showToast('Kunne ikke gemme verifikation.', 'error');
      }
    } catch (error) {
      console.error('Failed to update scan:', error);
      showToast('Kunne ikke gemme verifikation.', 'error');
    }
  };

  const handlePrepareFormatChange = () => {
    const dateValue = getCurrentDateValue();
    const isoDate = getCurrentISODate();
    
    if (!dateValue || !isoDate) {
      showToast('Vælg eller indtast en dato først.', 'warning');
      return;
    }
    
    setShowFormatChangeModal(true);
  };

  const renderCandidateGroup = (title: string, icon: any, candidates: ScanCandidate[], color: string) => {
    if (candidates.length === 0) return null;

    const Icon = icon;
    
    return (
      <div>
        <div className="flex items-center mb-3">
          <Icon className={`w-5 h-5 ${color} mr-2`} />
          <h4 className="text-md font-semibold text-gray-700">{title}</h4>
        </div>
        <div className="space-y-2">
          {candidates.map((candidate) => {
            const candidateId = `session_${candidate.type}_${candidate.iso}`;
            const isSelected = selectedCandidateId === candidateId || 
                             selectedCandidateId === candidate.iso ||
                             selectedCandidateId === `can:${candidate.iso}`;
            
            return (
              <div
                key={candidateId}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  isSelected
                    ? `border-${color.split('-')[1]}-500 bg-${color.split('-')[1]}-50`
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => setSelectedCandidateId(candidateId)}
                data-testid="card-candidate"
              >
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-medium text-gray-800">{candidate.display}</div>
                    <div className="text-sm text-gray-500">Score: {Math.round(candidate.score * 100)}%</div>
                    {candidate.snippet && (
                      <div className="text-xs text-gray-400 mt-1 truncate">{candidate.snippet}</div>
                    )}
                  </div>
                  <div className="text-sm text-gray-400">
                    {candidate.iso}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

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
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-amber-50">
      {/* Header */}
      <header className="bg-white/90 backdrop-blur-md border-b border-green-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center text-gray-600 hover:text-gray-800 transition-colors mr-4"
            >
              <ArrowLeft className="w-5 h-5 mr-1" />
              Tilbage til Dashboard
            </button>
            
            <h1 className="text-xl font-semibold text-gray-800">
              Dato Verifikation
            </h1>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* No OCR Data Banner */}
        {!hasOcrData && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6 flex items-center">
            <AlertTriangle className="w-5 h-5 text-amber-600 mr-3" />
            <div>
              <p className="text-amber-800 font-medium">Ingen OCR-data fundet</p>
              <p className="text-amber-700 text-sm">Indtast dato manuelt eller gå tilbage for at scanne igen.</p>
            </div>
          </div>
        )}

        {/* Verification Card */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-800 mb-2" data-testid="verify-title">
              Bekræft Opdaget Dato
            </h2>
            <p className="text-gray-600">
              Gennemgå og bekræft de opdagede datoinformationer
            </p>
          </div>

          {/* Raw OCR Text (Collapsible) */}
          {hasOcrData && (
            <div className="border-b border-gray-200">
              <button
                onClick={() => setOcrTextExpanded(!ocrTextExpanded)}
                className="w-full p-6 text-left hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-800">Udtrukket Tekst</h3>
                  {ocrTextExpanded ? (
                    <ChevronDown className="w-5 h-5 text-gray-500" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-gray-500" />
                  )}
                </div>
              </button>
              
              {ocrTextExpanded && (
                <div className="px-6 pb-6">
                  <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <pre className="whitespace-pre-wrap text-gray-800 font-mono text-sm leading-relaxed max-h-60 overflow-y-auto" data-testid="extracted-text">
                      {ocrText || scan?.extracted_text || 'Ingen tekst udtrukket'}
                    </pre>
                  </div>
                  {(ocrConfidence || scan?.confidence_score) && (
                    <div className="mt-2 text-sm text-gray-500">
                      OCR Tillid: {Math.round((ocrConfidence || scan?.confidence_score || 0) * 100)}%
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Date Candidates */}
          <div className="p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 mb-4" data-testid="candidates-title">Dato Kandidater</h3>
            
            {hasAnyCandidates ? (
              <div className="space-y-6">
                {renderCandidateGroup('Can Code', FileText, candidateGroups.can_code, 'text-green-600')}
                {renderCandidateGroup('Produktionsdatoer', Package, candidateGroups.production, 'text-blue-600')}
                {renderCandidateGroup('Udløbsdatoer (Beregnet)', Calendar, candidateGroups.expiry, 'text-amber-600')}
                {renderCandidateGroup('Andre Datoer', RotateCcw, candidateGroups.other, 'text-gray-600')}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p>Ingen datokandidater fundet</p>
                <p className="text-sm">Brug manuel indtastning nedenfor</p>
              </div>
            )}
          </div>

          {/* Manual Entry */}
          <div className="border-b border-gray-200">
            <button
              onClick={() => setManualEntryExpanded(!manualEntryExpanded)}
              className="w-full p-6 text-left hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Edit3 className="w-5 h-5 text-purple-600 mr-2" />
                  <h3 className="text-lg font-semibold text-gray-800">Manuel Indtastning</h3>
                </div>
                {manualEntryExpanded ? (
                  <ChevronDown className="w-5 h-5 text-gray-500" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-gray-500" />
                )}
              </div>
            </button>
            
            {manualEntryExpanded && (
              <div className="px-6 pb-6">
                <div className="p-4 rounded-lg border border-gray-200 bg-gray-50">
                  {!hasAnyCandidates && (
                    <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-sm text-blue-800">
                        <strong>Vejledning:</strong> Indtast datoen i det valgte format. 
                        For eksempel: 31.12.24 for DD.MM.YY eller 2024-12-31 for YYYY-MM-DD.
                      </p>
                    </div>
                  )}
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Datoværdi
                      </label>
                      <input
                        type="text"
                        value={manualDate}
                        onChange={(e) => {
                          setManualDate(e.target.value);
                          setSelectedCandidateId(null); // Clear candidate selection when typing manually
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                        placeholder={selectedFormat === 'DD.MM.YY' ? 'f.eks. 31.12.24' : 
                                   selectedFormat === 'DD.MM.YYYY' ? 'f.eks. 31.12.2024' :
                                   selectedFormat === 'DD/MM/YYYY' ? 'f.eks. 31/12/2024' : 
                                   'f.eks. 2024-12-31'}
                        data-testid="input-manual-date"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Datoformat
                      </label>
                      <select
                        value={selectedFormat}
                        onChange={(e) => setSelectedFormat(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                        data-testid="select-format"
                      >
                        {formatOptions.map((format) => (
                          <option key={format} value={format}>
                            {format}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Live Preview */}
          <div className="p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 mb-4" data-testid="preview-title">Live Forhåndsvisning</h3>
            
            {(selectedCandidate || manualDate) ? (
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-blue-700">Valgt Dato:</span>
                    <span className="text-sm font-medium text-blue-900">{getCurrentDateValue() || 'Ingen'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-blue-700">ISO Format:</span>
                    <span className="text-sm font-medium text-blue-900">{getCurrentISODate() || 'Ugyldig'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-blue-700">Type:</span>
                    <span className="text-sm font-medium text-blue-900">{getCurrentType()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-blue-700">Format:</span>
                    <span className="text-sm font-medium text-blue-900">{getCurrentFormat()}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 text-center text-gray-500">
                Vælg en datokandidater eller indtast en dato for at se forhåndsvisning
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="p-6">
            <div className="flex gap-3">
              <button
                onClick={handleVerify}
                className="flex items-center px-6 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors"
                data-testid="btn-verify"
              >
                <Check className="w-5 h-5 mr-2" />
                Bekræft
              </button>
              <button
                onClick={handlePrepareFormatChange}
                className="flex items-center px-6 py-3 bg-amber-600 text-white font-semibold rounded-lg hover:bg-amber-700 transition-colors"
              >
                <RotateCcw className="w-5 h-5 mr-2" />
                Forbered Formatændring
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Format Change Modal */}
      {showFormatChangeModal && (
        <FormatChangeModal
          isOpen={showFormatChangeModal}
          onClose={() => setShowFormatChangeModal(false)}
          formatData={{
            new_format_date: getCurrentDateValue(),
            new_format_format: getCurrentFormat(),
          }}
        />
      )}
    </div>
  );
}
