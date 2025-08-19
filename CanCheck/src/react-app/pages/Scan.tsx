import { useState, useEffect } from 'react';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Copy, FileText, Clock, CheckCircle, AlertCircle, Code } from 'lucide-react';
import type { Scan } from '@/shared/types';
import DateHighlight from '@/react-app/components/DateHighlight';
import { extractDateFromText } from '@/react-app/utils/dateExtraction';

export default function ScanPage() {
  const { user, isPending } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [scan, setScan] = useState<Scan | null>(null);
  const [loading, setLoading] = useState(true);
  const [copying, setCopying] = useState<string | null>(null);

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
        setScan(data);
      } else if (response.status === 404) {
        navigate('/dashboard');
      }
    } catch (error) {
      console.error('Failed to fetch scan:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopying(type);
      setTimeout(() => setCopying(null), 2000);
    } catch (error) {
      console.error('Failed to copy text:', error);
    }
  };

  const generateJsonPayload = () => {
    if (!scan) return null;

    const extractionResult = scan.extracted_text ? extractDateFromText(scan.extracted_text) : { candidates: [], bestMatch: null };
    
    let selectedDate = null;
    if (scan.detected_date && scan.is_verified) {
      selectedDate = {
        iso: scan.detected_date,
        format: scan.detected_date_format || 'Unknown',
        type: 'Manual' // Since we don't store the original type, default to Manual
      };
    } else if (extractionResult.bestMatch) {
      const source = extractionResult.bestMatch.source || 'other';
      let type = 'Other';
      if (source === 'production') type = 'Production';
      else if (source === 'expiry(calc)') type = 'Expiry';
      else if (source === 'can_code') type = 'Can Code';
      
      selectedDate = {
        iso: extractionResult.bestMatch.iso,
        format: extractionResult.bestMatch.format,
        type: type
      };
    }

    return {
      rawText: scan.extracted_text || '',
      candidates: extractionResult.candidates.map(candidate => ({
        iso: candidate.iso,
        display: candidate.display,
        format: candidate.format,
        score: candidate.score,
        snippet: candidate.snippet,
        source: candidate.source || 'other'
      })),
      selected: selectedDate,
      meta: {
        ocrConfidence: scan.confidence_score || 0,
        source: scan.document_type?.includes('can') ? 'can' : 'sheet'
      }
    };
  };

  if (isPending || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="animate-spin">
          <FileText className="w-8 h-8 text-blue-600" />
        </div>
      </div>
    );
  }

  if (!user || !scan) {
    return null;
  }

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
              Scan Results
            </h1>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Scan Details */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-6">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-gray-800">
                  Scan Results
                </h2>
                <p className="text-gray-700 mt-1">
                  Scanned on {new Date(scan.created_at).toLocaleString()}
                </p>
              </div>
              
              <div className="flex items-center">
                {scan.is_processing ? (
                  <div className="flex items-center text-amber-700 bg-amber-100 px-3 py-2 rounded-lg">
                    <Clock className="w-5 h-5 mr-2" />
                    <span className="font-medium">Processing</span>
                  </div>
                ) : scan.extracted_text ? (
                  <div className="flex items-center text-green-700 bg-green-100 px-3 py-2 rounded-lg">
                    <CheckCircle className="w-5 h-5 mr-2" />
                    <span className="font-medium">Complete</span>
                  </div>
                ) : (
                  <div className="flex items-center text-red-600 bg-red-50 px-3 py-2 rounded-lg">
                    <AlertCircle className="w-5 h-5 mr-2" />
                    <span className="font-medium">Failed</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Image Preview */}
          <div className="p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Scanned Image</h3>
            <div className="aspect-video bg-gradient-to-br from-green-100 to-amber-100 rounded-lg flex items-center justify-center">
              <FileText className="w-16 h-16 text-gray-400" />
            </div>
          </div>

          {/* Extracted Text */}
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Extracted Text</h3>
              {scan.extracted_text && (
                <button
                  onClick={() => copyToClipboard(scan.extracted_text!, 'text')}
                  className="flex items-center px-3 py-2 text-sm text-green-600 hover:text-green-700 transition-colors"
                >
                  <Copy className="w-4 h-4 mr-1" />
                  {copying === 'text' ? 'Copied!' : 'Copy Text'}
                </button>
              )}
            </div>

            {scan.is_processing ? (
              <div className="flex items-center justify-center py-8 text-gray-500">
                <Clock className="w-6 h-6 mr-2" />
                <span>Processing can bottom image... Detecting date...</span>
              </div>
            ) : scan.extracted_text ? (
              <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                <DateHighlight text={scan.extracted_text} />
              </div>
            ) : (
              <div className="flex items-center justify-center py-8 text-gray-500">
                <AlertCircle className="w-6 h-6 mr-2" />
                <span>No text could be detected in this image.</span>
              </div>
            )}

            {/* Metadata */}
            {scan.confidence_score && (
              <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
                <span>Confidence Score: {Math.round(scan.confidence_score * 100)}%</span>
                {scan.document_type && (
                  <span>Document Type: {scan.document_type}</span>
                )}
              </div>
            )}
          </div>

          {/* JSON Payload */}
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                <Code className="w-5 h-5 mr-2" />
                Scan Data
              </h3>
              <div className="flex gap-2">
                {(() => {
                  const payload = generateJsonPayload();
                  const selectedDate = payload?.selected;
                  
                  return (
                    <>
                      {selectedDate && (
                        <>
                          <button
                            onClick={() => copyToClipboard(selectedDate.iso, 'iso')}
                            className="flex items-center px-3 py-2 text-sm text-blue-600 hover:text-blue-700 transition-colors"
                          >
                            <Copy className="w-4 h-4 mr-1" />
                            {copying === 'iso' ? 'Copied!' : 'Copy ISO'}
                          </button>
                          <button
                            onClick={() => copyToClipboard(`${selectedDate.iso} (${selectedDate.format})`, 'formatted')}
                            className="flex items-center px-3 py-2 text-sm text-purple-600 hover:text-purple-700 transition-colors"
                          >
                            <Copy className="w-4 h-4 mr-1" />
                            {copying === 'formatted' ? 'Copied!' : 'Copy Formatted'}
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => copyToClipboard(JSON.stringify(payload, null, 2), 'json')}
                        className="flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-700 transition-colors"
                      >
                        <Copy className="w-4 h-4 mr-1" />
                        {copying === 'json' ? 'Copied!' : 'Copy JSON'}
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <pre className="whitespace-pre-wrap text-sm text-gray-800 font-mono overflow-x-auto">
                {JSON.stringify(generateJsonPayload(), null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
