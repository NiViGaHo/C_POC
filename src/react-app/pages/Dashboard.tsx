import { useState, useEffect } from 'react';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate } from 'react-router';
import { Camera, FileText, Clock, CheckCircle, LogOut, User, Users, Loader2 } from 'lucide-react';
import type { Scan } from '@/shared/types';
import CameraCapture from '@/react-app/components/CameraCapture';
import { isTestMode } from '@/react-app/testing/testMode';

export default function Dashboard() {
  const { user, logout, isPending } = useAuth();
  const navigate = useNavigate();
  const [scans, setScans] = useState<Scan[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCamera, setShowCamera] = useState(false);
  const [scanType, setScanType] = useState<'document' | 'can'>('document');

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
    if (currentUser) {
      fetchScans();
    }
  }, [user]);

  const fetchScans = async () => {
    try {
      const response = await fetch('/api/scans');
      if (response.ok) {
        const data = await response.json();
        setScans(data);
      }
    } catch (error) {
      console.error('Failed to fetch scans:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleImageCapture = async (scanId: number) => {
    try {
      setShowCamera(false);
      
      // For document scans, redirect to verification page
      if (scanType === 'document') {
        navigate(`/verify/${scanId}`);
      } else {
        // For can scans, redirect to scan details page
        navigate(`/scan/${scanId}`);
      }
    } catch (error) {
      console.error('Failed to process image:', error);
    }
  };

  const startDocumentScan = () => {
    setScanType('document');
    setShowCamera(true);
  };

  const startCanScan = () => {
    setScanType('can');
    setShowCamera(true);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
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
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-amber-50">
      {/* Header */}
      <header className="bg-white/90 backdrop-blur-md border-b border-green-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="p-2 bg-green-600 rounded-lg mr-3">
                <Camera className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-xl font-bold text-gray-800">CanCheck</h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/teams')}
                className="flex items-center px-3 py-2 text-sm text-blue-600 hover:text-blue-700 transition-colors"
              >
                <Users className="w-4 h-4 mr-1" />
                Teams
              </button>
              <div className="flex items-center text-sm text-gray-600">
                <User className="w-4 h-4 mr-2" />
                {currentUser.email}
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
              >
                <LogOut className="w-4 h-4 mr-1" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <div className="bg-white rounded-xl p-6 shadow-md border border-green-100 mb-6">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">
              Welcome to CanCheck
            </h2>
            <p className="text-lg text-gray-700 mb-4">
              Production line quality assurance made simple. Scan documents and verify can dates efficiently.
            </p>
            
            {/* Feature highlights */}
            <div className="grid md:grid-cols-2 gap-4 mt-6">
              <div className="flex items-center p-3 bg-green-50 rounded-lg border border-green-200">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                  <FileText className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-800">Document Scanning</h4>
                  <p className="text-sm text-gray-600">Extract date labels from product documents</p>
                </div>
              </div>
              
              <div className="flex items-center p-3 bg-amber-50 rounded-lg border border-amber-200">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center mr-3">
                  <Camera className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-800">Can Quality Check</h4>
                  <p className="text-sm text-gray-600">15-minute QA verification of can dates</p>
                </div>
              </div>
            </div>
          </div>
          
          <h3 className="text-xl font-bold text-gray-800 mb-2">
            Recent Scans
          </h3>
          <p className="text-gray-700">
            Track your production line scans and quality checks
          </p>
        </div>

        {/* Action Buttons */}
        <div className="mb-8 flex flex-col sm:flex-row gap-4">
          <button
            onClick={startDocumentScan}
            className="inline-flex items-center px-6 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors shadow-md"
            data-testid="scan-document"
          >
            <FileText className="w-5 h-5 mr-2" />
            Scan Document
          </button>
          
          <button
            onClick={startCanScan}
            className="inline-flex items-center px-6 py-3 bg-amber-600 text-white font-semibold rounded-lg hover:bg-amber-700 transition-colors shadow-md"
            data-testid="scan-can"
          >
            <Camera className="w-5 h-5 mr-2" />
            Scan Can
          </button>
        </div>

        {/* Scans Grid */}
        {scans.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-800 mb-2">No scans yet</h3>
            <p className="text-gray-600 mb-6">Start by scanning a document or can</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={startDocumentScan}
                data-testid="scan-document"
                className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <FileText className="w-4 h-4 mr-2" />
                Scan Document
              </button>
              <button
                onClick={startCanScan}
                data-testid="scan-can"
                className="inline-flex items-center px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors"
              >
                <Camera className="w-4 h-4 mr-2" />
                Scan Can
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {scans.map((scan) => (
              <div
                key={scan.id}
                onClick={() => navigate(`/scan/${scan.id}`)}
                className="bg-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer overflow-hidden group"
              >
                <div className="aspect-video bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                  <FileText className="w-12 h-12 text-gray-400 group-hover:text-gray-600 transition-colors" />
                </div>
                
                <div className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-500">
                      {new Date(scan.created_at).toLocaleDateString()}
                    </span>
                    <div className="flex items-center">
                      {scan.is_processing ? (
                        <div className="flex items-center text-orange-600">
                          <Clock className="w-4 h-4 mr-1" />
                          <span className="text-xs">Processing</span>
                        </div>
                      ) : (
                        <div className="flex items-center text-green-600">
                          <CheckCircle className="w-4 h-4 mr-1" />
                          <span className="text-xs">Complete</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <p className="text-sm text-gray-700 line-clamp-3">
                    {scan.extracted_text || 'Processing...'}
                  </p>
                  
                  {scan.confidence_score && (
                    <div className="mt-2 text-xs text-gray-500">
                      Confidence: {Math.round(scan.confidence_score * 100)}%
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Camera Modal */}
      {showCamera && (
        <CameraCapture
          onCapture={handleImageCapture}
          onClose={() => setShowCamera(false)}
          scanType={scanType}
        />
      )}
    </div>
  );
}
