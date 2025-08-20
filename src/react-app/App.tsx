import { BrowserRouter as Router, Routes, Route } from "react-router";
import { AuthProvider } from "@getmocha/users-service/react";
import LoginPage from "@/react-app/pages/Login";
import AuthCallbackPage from "@/react-app/pages/AuthCallback";
import DashboardPage from "@/react-app/pages/Dashboard";
import ScanPage from "@/react-app/pages/Scan";
import VerifyPage from "@/react-app/pages/Verify";
import ResultPage from "@/react-app/pages/Result";
import TeamsPage from "@/react-app/pages/Teams";
import TeamDetailPage from "@/react-app/pages/TeamDetail";

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/scan/:id" element={<ScanPage />} />
          <Route path="/verify/:id" element={<VerifyPage />} />
          <Route path="/result" element={<ResultPage />} />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/teams/:id" element={<TeamDetailPage />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
