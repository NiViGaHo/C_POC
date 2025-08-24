import { useState, useEffect } from 'react';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate } from 'react-router';
import { Camera, FileText, Clock, CheckCircle, LogOut, User, Users, Loader2 } from 'lucide-react';
import type { Scan } from '@/shared/types';
import CameraCapture from '@/react-app/components/CameraCapture';
import { isTestMode } from '@/react-app/testing/testMode';
import { DashboardScreen } from '@/react-app/components/screens/DashboardScreen';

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

  const hasMissedRuns = false; // TODO: compute from schedule endpoint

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
        {/* Lovable DashboardScreen with Mocha data */}
        <DashboardScreen loading={false} hasMissedRuns={hasMissedRuns} />

        {/* Action Buttons */}
        <div className="mb-8 flex flex-col sm:flex-row gap-4 mt-8">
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
