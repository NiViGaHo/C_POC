import { useEffect } from 'react';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate } from 'react-router';
import { Camera, FileText, LogIn, Shield, Loader2 } from 'lucide-react';
import { isTestMode } from '@/react-app/testing/testMode';

export default function Login() {
  const { user, isPending, redirectToLogin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // In test mode, fake a logged-in user to bypass auth
    if (isTestMode() && !isPending) {
      const mockUser = (window as any).__AUTH_USER__;
      if (mockUser) {
        navigate('/dashboard');
        return;
      }
    }
    
    if (!isPending && user) {
      navigate('/dashboard');
    }
  }, [user, isPending, navigate]);

  if (isPending) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-green-50 to-amber-50">
        <Loader2 className="w-8 h-8 text-green-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-amber-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo/Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-6">
            <div className="p-4 bg-green-600 rounded-2xl shadow-lg">
              <Camera className="w-12 h-12 text-white" />
            </div>
          </div>
          
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            <span className="bg-gradient-to-r from-green-600 to-amber-600 bg-clip-text text-transparent">
              CanCheck
            </span>
          </h1>
          
          <p className="text-gray-700">
            Production Line Quality Assurance
          </p>
        </div>

        {/* Login Form */}
        <div className="bg-white rounded-2xl shadow-lg p-8 border border-green-100">
          <div className="text-center mb-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-2">
              Sign In to Continue
            </h2>
            <p className="text-gray-600">
              Access your quality assurance dashboard
            </p>
          </div>

          <button
            onClick={redirectToLogin}
            className="w-full flex items-center justify-center px-6 py-4 text-lg font-semibold text-white bg-green-600 rounded-xl hover:bg-green-700 transition-all duration-200 shadow-md hover:shadow-lg"
          >
            <LogIn className="w-5 h-5 mr-3" />
            Sign In with Google
          </button>

          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-center text-sm text-gray-600">
              <Shield className="w-4 h-4 mr-2" />
              Secure authentication for authorized personnel only
            </div>
          </div>
        </div>

        {/* Features Preview */}
        <div className="mt-8 bg-white/70 backdrop-blur rounded-xl p-6 border border-green-100">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 text-center">
            What you can do:
          </h3>
          
          <div className="space-y-3">
            <div className="flex items-center text-gray-700">
              <FileText className="w-5 h-5 text-green-600 mr-3 flex-shrink-0" />
              <span>Scan product documents for date verification</span>
            </div>
            
            <div className="flex items-center text-gray-700">
              <Camera className="w-5 h-5 text-amber-600 mr-3 flex-shrink-0" />
              <span>Quick QA checks on can bottom dates</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
