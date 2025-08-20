import { useState, useEffect } from 'react';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate } from 'react-router';
import { ArrowLeft, Copy, FileText, CheckCircle, RotateCcw, Calendar, Clock, Package } from 'lucide-react';
import { useScanSession } from '@/react-app/state/scanSession';
import { isTestMode } from '@/react-app/testing/testMode';

// Helper to create toast notifications with test-mode friendly durations
const createToast = (message: string, type: 'success' | 'error' = 'success') => {
  const duration = isTestMode() ? 2000 : 3000;
  
  const toast = document.createElement('div');
  toast.className = `fixed top-4 right-4 px-4 py-2 rounded-lg shadow-lg z-50 text-white ${
    type === 'success' ? 'bg-green-500' : 'bg-red-500'
  }`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => {
    if (document.body.contains(toast)) {
      document.body.removeChild(toast);
    }
  }, duration);
};

export default function ResultPage() {
  const { user, isPending } = useAuth();
  const navigate = useNavigate();
  const [copying, setCopying] = useState<string | null>(null);
  
  // Use scan session state
  const { 
    ocrText, 
    ocrConfidence, 
    candidates, 
    selected,
    scanId,
    scanType,
    processingStartTime,
    processingEndTime,
    ocrMode,
    reset 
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

  // Redirect to dashboard if no selection data
  useEffect(() => {
    if (!isPending && !selected) {
      navigate('/dashboard');
    }
  }, [selected, isPending, navigate]);

  // Show toast message (using helper function)
  const showToast = createToast;

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopying(type);
      setTimeout(() => setCopying(null), 2000);
      
      // Show success toast
      const messages = {
        'iso': 'ISO dato kopieret!',
        'formatted': 'Formateret dato kopieret!',
        'json': 'JSON data kopieret!'
      };
      showToast(messages[type as keyof typeof messages] || 'Kopieret!');
    } catch (error) {
      console.error('Failed to copy text:', error);
      showToast('Kopiering fejlede', 'error');
    }
  };

  const getProcessingMs = (): number | null => {
    if (processingStartTime && processingEndTime) {
      return processingEndTime - processingStartTime;
    }
    return null;
  };

  const getFormattedDate = (): string => {
    if (!selected) return '';
    
    // Format the ISO date according to the selected format
    const [year, month, day] = selected.iso.split('-');
    
    switch (selected.format) {
      case 'DD.MM.YY':
        return `${day}.${month}.${year.slice(-2)}`;
      case 'DD.MM.YYYY':
        return `${day}.${month}.${year}`;
      case 'DD/MM/YYYY':
        return `${day}/${month}/${year}`;
      case 'YYYY-MM-DD':
        return selected.iso;
      default:
        return selected.iso;
    }
  };

  const generateJsonPayload = () => {
    const processingMs = getProcessingMs();
    
    return {
      rawText: ocrText || '',
      candidates: candidates.map(candidate => ({
        iso: candidate.iso,
        display: candidate.display,
        score: candidate.score,
        snippet: candidate.snippet,
        type: candidate.type,
        format: candidate.format,
        source: candidate.source
      })),
      selected: selected ? {
        iso: selected.iso,
        format: selected.format,
        type: selected.type,
        ...(selected.time && { time: selected.time }),
        ...(selected.batch && { batch: selected.batch })
      } : null,
      meta: {
        ocrConfidence: ocrConfidence || 0,
        processingMs: processingMs,
        sourceMode: ocrMode || (scanType === 'can' ? 'stamp' : 'sheet'),
        scanId: scanId
      }
    };
  };

  const handleStartOver = () => {
    reset();
    navigate('/dashboard');
  };

  const handleNewScan = () => {
    reset();
    navigate('/dashboard');
  };

  if (isPending) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // In test mode, use mock user or fall back to actual user
  const currentUser = isTestMode() ? ((window as any).__AUTH_USER__ || user) : user;
  
  if (!currentUser || !selected) {
    return null;
  }

  const formattedDate = getFormattedDate();
  const processingMs = getProcessingMs();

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
              Scan Resultat
            </h1>
            
            <div className="ml-auto flex gap-2">
              <button
                onClick={handleStartOver}
                className="flex items-center px-3 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                data-testid="btn-start-over"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Start Over
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Success Message */}
        <div className="bg-green-50 border border-green-200 rounded-xl p-6 mb-6">
          <div className="flex items-center">
            <CheckCircle className="w-8 h-8 text-green-600 mr-4" />
            <div>
              <h2 className="text-xl font-bold text-green-800">Dato Bekræftet!</h2>
              <p className="text-green-700">Din datoverifikation er blevet gemt succesfuldt.</p>
            </div>
          </div>
        </div>

        {/* Verified Date Card */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-6">
          <div className="p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Bekræftet Dato</h3>
            
            <div className="bg-blue-50 rounded-lg p-6 border border-blue-200">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="flex items-center mb-2">
                    <Calendar className="w-5 h-5 text-blue-600 mr-2" />
                    <span className="text-sm font-medium text-blue-800">ISO Dato</span>
                  </div>
                  <div className="text-2xl font-bold text-blue-900">{selected.iso}</div>
                  <div className="text-sm text-blue-700">ISO 8601 Format</div>
                </div>
                
                <div>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-blue-700">Formateret:</span>
                      <span className="text-sm font-medium text-blue-900">{formattedDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-blue-700">Format:</span>
                      <span className="text-sm font-medium text-blue-900">{selected.format}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-blue-700">Type:</span>
                      <span className="text-sm font-medium text-blue-900">{selected.type}</span>
                    </div>
                    {scanId && (
                      <div className="flex justify-between">
                        <span className="text-sm text-blue-700">Scan ID:</span>
                        <span className="text-sm font-medium text-blue-900">{scanId}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Can metadata if available */}
              {(selected.time || selected.batch) && (
                <div className="mt-6 pt-6 border-t border-blue-200">
                  <h4 className="text-sm font-medium text-blue-800 mb-3">Can Metadata</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {selected.time && (
                      <div className="flex items-center">
                        <Clock className="w-4 h-4 text-blue-600 mr-2" />
                        <span className="text-sm text-blue-700">Tid:</span>
                        <span className="text-sm font-medium text-blue-900 ml-2">{selected.time}</span>
                      </div>
                    )}
                    {selected.batch && (
                      <div className="flex items-center">
                        <Package className="w-4 h-4 text-blue-600 mr-2" />
                        <span className="text-sm text-blue-700">Batch:</span>
                        <span className="text-sm font-medium text-blue-900 ml-2">{selected.batch}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Copy Actions */}
          <div className="p-6 border-b border-gray-200">
            <h4 className="text-md font-semibold text-gray-800 mb-3">Hurtig Kopiering</h4>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => copyToClipboard(selected.iso, 'iso')}
                className="flex items-center px-3 py-2 text-sm text-blue-600 hover:text-blue-700 border border-blue-300 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <Copy className="w-4 h-4 mr-1" />
                {copying === 'iso' ? 'Kopieret!' : 'Copy ISO'}
              </button>
              
              <button
                onClick={() => copyToClipboard(formattedDate, 'formatted')}
                className="flex items-center px-3 py-2 text-sm text-purple-600 hover:text-purple-700 border border-purple-300 rounded-lg hover:bg-purple-50 transition-colors"
              >
                <Copy className="w-4 h-4 mr-1" />
                {copying === 'formatted' ? 'Kopieret!' : 'Copy Formatted'}
              </button>
              
              <button
                onClick={() => copyToClipboard(JSON.stringify(generateJsonPayload(), null, 2), 'json')}
                className="flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <Copy className="w-4 h-4 mr-1" />
                {copying === 'json' ? 'Kopieret!' : 'Copy JSON'}
              </button>
            </div>
          </div>

          {/* JSON Payload Display */}
          <div className="p-6">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-md font-semibold text-gray-800">Scan Data (JSON)</h4>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 max-h-60 overflow-y-auto">
              <pre className="whitespace-pre-wrap text-sm text-gray-800 font-mono">
                {JSON.stringify(generateJsonPayload(), null, 2)}
              </pre>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-6">
          <div className="p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Scan Oversigt</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <div className="text-2xl font-bold text-blue-900">{candidates.length}</div>
                <div className="text-sm text-blue-700">Datokandidater</div>
              </div>
              
              <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                <div className="text-2xl font-bold text-green-900">
                  {Math.round((ocrConfidence || 0) * 100)}%
                </div>
                <div className="text-sm text-green-700">OCR Tillid</div>
              </div>
              
              <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                <div className="text-2xl font-bold text-purple-900">
                  {ocrMode === 'stamp' ? 'Stamp' : ocrMode === 'sheet' ? 'Sheet' : scanType === 'can' ? 'Can' : 'Document'}
                </div>
                <div className="text-sm text-purple-700">OCR Mode</div>
              </div>
              
              {processingMs && (
                <div className="bg-amber-50 rounded-lg p-4 border border-amber-200">
                  <div className="text-2xl font-bold text-amber-900">{processingMs}ms</div>
                  <div className="text-sm text-amber-700">Processing</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-8 flex gap-4 justify-center">
          <button
            onClick={handleNewScan}
            className="flex items-center px-6 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors"
          >
            <FileText className="w-5 h-5 mr-2" />
            Ny Scan
          </button>
          
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center px-6 py-3 border border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
          >
            Se Alle Scans
          </button>
        </div>
      </div>
    </div>
  );
}
