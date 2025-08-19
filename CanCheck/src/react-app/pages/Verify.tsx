import { useState, useEffect } from 'react';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Edit3, Check, X, Save, RotateCcw, AlertTriangle, Calendar, Package, FileText } from 'lucide-react';
import type { Scan } from '@/shared/types';
import { extractDateFromText, formatDateForDisplay, validateDateFormat, commonDateFormats, type DateCandidate } from '@/react-app/utils/dateExtraction';
import FormatChangeModal from '@/react-app/components/FormatChangeModal';

export default function VerifyPage() {
  const { user, isPending } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [scan, setScan] = useState<Scan | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCandidate, setSelectedCandidate] = useState<DateCandidate | null>(null);
  const [manualDate, setManualDate] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('DD.MM.YY');
  const [showFormatChangeModal, setShowFormatChangeModal] = useState(false);
  const [extractionResult, setExtractionResult] = useState<{ candidates: DateCandidate[]; bestMatch: DateCandidate | null } | null>(null);

  useEffect(() => {
    if (!isPending && !user) {
      navigate('/');
    }
  }, [user, isPending, navigate]);

  useEffect(() => {
    if (user && id) {
      fetchScan();
    }
  }, [user, id]);

  const fetchScan = async () => {
    try {
      const response = await fetch(`/api/scans/${id}`);
      if (response.ok) {
        const data = await response.json();
        console.log('Fetched scan data:', data);
        setScan(data);
        
        // Extract dates from the text
        if (data.extracted_text) {
          const result = extractDateFromText(data.extracted_text);
          setExtractionResult(result);
          
          // Auto-select best match if available
          if (result.bestMatch) {
            setSelectedCandidate(result.bestMatch);
          }
        }
      } else if (response.status === 404) {
        navigate('/dashboard');
      } else {
        console.error('Failed to fetch scan:', response.status, await response.text());
      }
    } catch (error) {
      console.error('Failed to fetch scan:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupCandidatesByType = (candidates: DateCandidate[]) => {
    const groups: Record<string, DateCandidate[]> = {
      production: [],
      expiry: [],
      can_code: [],
      other: []
    };

    candidates.forEach(candidate => {
      const source = candidate.source || 'other';
      if (source === 'production') {
        groups.production.push(candidate);
      } else if (source === 'expiry(calc)') {
        groups.expiry.push(candidate);
      } else if (source === 'can_code') {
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

  const getCurrentISODate = () => {
    if (selectedCandidate) {
      return selectedCandidate.iso;
    }
    
    // Try to parse manual date based on selected format
    if (manualDate && validateDateFormat(manualDate, selectedFormat)) {
      // This is a simplified conversion - in production you'd want more robust parsing
      try {
        const parts = manualDate.split(/[\/\-\.]/);
        if (selectedFormat === 'DD.MM.YY' && parts.length === 3) {
          const day = parseInt(parts[0], 10);
          const month = parseInt(parts[1], 10);
          let year = parseInt(parts[2], 10);
          if (year < 100) {
            year += year > 50 ? 1900 : 2000;
          }
          return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
        }
      } catch {
        // Fallback to current date if parsing fails
      }
    }
    
    return '';
  };

  const getCurrentType = () => {
    if (selectedCandidate) {
      const source = selectedCandidate.source || 'other';
      if (source === 'production') return 'Production';
      if (source === 'expiry(calc)') return 'Expiry';
      if (source === 'can_code') return 'Can Code';
      return 'Other';
    }
    return 'Manual';
  };

  const handleVerify = async () => {
    const dateValue = getCurrentDateValue();
    const isoDate = getCurrentISODate();
    const dateType = getCurrentType();
    
    if (!dateValue || !isoDate) {
      // Show toast notification
      alert('Please select a date candidate or enter a manual date before verifying.');
      return;
    }

    try {
      const response = await fetch(`/api/scans/${scan?.id}/verify`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          verified_date: dateValue,
          verified_format: selectedCandidate?.format || selectedFormat,
        }),
      });

      if (response.ok) {
        // Navigate with verification data
        navigate('/dashboard', { 
          state: { 
            verificationResult: {
              iso: isoDate,
              formatted: formatDateForDisplay(dateValue, selectedCandidate?.format || selectedFormat),
              type: dateType
            }
          }
        });
      } else {
        console.error('Failed to update scan:', response.status, await response.text());
        throw new Error('Failed to update scan');
      }
    } catch (error) {
      console.error('Failed to update scan:', error);
      alert('Failed to save verification. Please try again.');
    }
  };

  const handlePrepareFormatChange = () => {
    const dateValue = getCurrentDateValue();
    const isoDate = getCurrentISODate();
    
    if (!dateValue || !isoDate) {
      alert('Please select or enter a date before preparing format change.');
      return;
    }
    
    setShowFormatChangeModal(true);
  };

  if (isPending || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="animate-spin">
          <Check className="w-8 h-8 text-blue-600" />
        </div>
      </div>
    );
  }

  if (!user || !scan) {
    return null;
  }

  const candidateGroups = extractionResult ? groupCandidatesByType(extractionResult.candidates) : { production: [], expiry: [], can_code: [], other: [] };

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
              Back to Dashboard
            </button>
            
            <h1 className="text-xl font-semibold text-gray-800">
              Date Verification
            </h1>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Verification Card */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              Verify Detected Date
            </h2>
            <p className="text-gray-600">
              Review and verify the detected date information
            </p>
          </div>

          {/* Extracted Text Preview */}
          <div className="p-6 bg-gray-50 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 mb-3">Extracted Text</h3>
            <div className="bg-white rounded-lg p-4 border border-gray-200">
              <pre className="whitespace-pre-wrap text-gray-800 font-mono text-sm leading-relaxed">
                {scan.extracted_text || 'No text extracted'}
              </pre>
            </div>
            {scan.confidence_score && (
              <div className="mt-2 text-sm text-gray-500">
                OCR Confidence: {Math.round(scan.confidence_score * 100)}%
              </div>
            )}
          </div>

          {/* Date Candidates */}
          <div className="p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Date Candidates</h3>
            
            <div className="space-y-6">
              {/* Production Dates */}
              {candidateGroups.production.length > 0 && (
                <div>
                  <div className="flex items-center mb-3">
                    <Package className="w-5 h-5 text-blue-600 mr-2" />
                    <h4 className="text-md font-semibold text-gray-700">Production Dates</h4>
                  </div>
                  <div className="space-y-2">
                    {candidateGroups.production.map((candidate, index) => (
                      <div
                        key={`production-${index}`}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          selectedCandidate === candidate
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-blue-300'
                        }`}
                        onClick={() => setSelectedCandidate(candidate)}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <div className="font-medium text-gray-800">{candidate.display}</div>
                            <div className="text-sm text-gray-500">{candidate.format} • Score: {Math.round(candidate.score * 100)}%</div>
                          </div>
                          <div className="text-sm text-gray-400">
                            {candidate.iso}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Expiry Dates */}
              {candidateGroups.expiry.length > 0 && (
                <div>
                  <div className="flex items-center mb-3">
                    <Calendar className="w-5 h-5 text-amber-600 mr-2" />
                    <h4 className="text-md font-semibold text-gray-700">Expiry Dates</h4>
                  </div>
                  <div className="space-y-2">
                    {candidateGroups.expiry.map((candidate, index) => (
                      <div
                        key={`expiry-${index}`}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          selectedCandidate === candidate
                            ? 'border-amber-500 bg-amber-50'
                            : 'border-gray-200 hover:border-amber-300'
                        }`}
                        onClick={() => setSelectedCandidate(candidate)}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <div className="font-medium text-gray-800">{candidate.display}</div>
                            <div className="text-sm text-gray-500">{candidate.format} • Score: {Math.round(candidate.score * 100)}%</div>
                          </div>
                          <div className="text-sm text-gray-400">
                            {candidate.iso}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Can Codes */}
              {candidateGroups.can_code.length > 0 && (
                <div>
                  <div className="flex items-center mb-3">
                    <FileText className="w-5 h-5 text-green-600 mr-2" />
                    <h4 className="text-md font-semibold text-gray-700">Can Codes</h4>
                  </div>
                  <div className="space-y-2">
                    {candidateGroups.can_code.map((candidate, index) => (
                      <div
                        key={`can-code-${index}`}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          selectedCandidate === candidate
                            ? 'border-green-500 bg-green-50'
                            : 'border-gray-200 hover:border-green-300'
                        }`}
                        onClick={() => setSelectedCandidate(candidate)}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <div className="font-medium text-gray-800">{candidate.display}</div>
                            <div className="text-sm text-gray-500">{candidate.format} • Score: {Math.round(candidate.score * 100)}%</div>
                          </div>
                          <div className="text-sm text-gray-400">
                            {candidate.iso}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Other Dates */}
              {candidateGroups.other.length > 0 && (
                <div>
                  <div className="flex items-center mb-3">
                    <RotateCcw className="w-5 h-5 text-gray-600 mr-2" />
                    <h4 className="text-md font-semibold text-gray-700">Other Dates</h4>
                  </div>
                  <div className="space-y-2">
                    {candidateGroups.other.map((candidate, index) => (
                      <div
                        key={`other-${index}`}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          selectedCandidate === candidate
                            ? 'border-gray-500 bg-gray-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => setSelectedCandidate(candidate)}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <div className="font-medium text-gray-800">{candidate.display}</div>
                            <div className="text-sm text-gray-500">{candidate.format} • Score: {Math.round(candidate.score * 100)}%</div>
                          </div>
                          <div className="text-sm text-gray-400">
                            {candidate.iso}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Manual Entry */}
              <div>
                <div className="flex items-center mb-3">
                  <Edit3 className="w-5 h-5 text-purple-600 mr-2" />
                  <h4 className="text-md font-semibold text-gray-700">Manual Entry</h4>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-gray-50">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Date Value
                      </label>
                      <input
                        type="text"
                        value={manualDate}
                        onChange={(e) => {
                          setManualDate(e.target.value);
                          setSelectedCandidate(null); // Clear candidate selection when typing manually
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                        placeholder="e.g., 31.12.24"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Date Format
                      </label>
                      <select
                        value={selectedFormat}
                        onChange={(e) => setSelectedFormat(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      >
                        {commonDateFormats.map((format) => (
                          <option key={format} value={format}>
                            {format}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Preview */}
              {(selectedCandidate || manualDate) && (
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <h4 className="text-md font-semibold text-blue-800 mb-2">Live Preview</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-blue-700">Selected Date:</span>
                      <span className="text-sm font-medium text-blue-900">{getCurrentDateValue()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-blue-700">ISO Format:</span>
                      <span className="text-sm font-medium text-blue-900">{getCurrentISODate()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-blue-700">Type:</span>
                      <span className="text-sm font-medium text-blue-900">{getCurrentType()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-blue-700">Format:</span>
                      <span className="text-sm font-medium text-blue-900">
                        {selectedCandidate?.format || selectedFormat}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleVerify}
                  className="flex items-center px-6 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors"
                >
                  <Check className="w-5 h-5 mr-2" />
                  Verify
                </button>
                <button
                  onClick={handlePrepareFormatChange}
                  className="flex items-center px-6 py-3 bg-amber-600 text-white font-semibold rounded-lg hover:bg-amber-700 transition-colors"
                >
                  <RotateCcw className="w-5 h-5 mr-2" />
                  Prepare Format Change
                </button>
              </div>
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
            new_format_format: selectedCandidate?.format || selectedFormat,
          }}
        />
      )}
    </div>
  );
}
