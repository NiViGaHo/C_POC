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
import { TooltipProvider } from "@/react-app/components/ui/tooltip";
import { Toaster as ShadToaster } from "@/react-app/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/react-app/components/ui/sonner";
import { AppShell } from "@/react-app/components/layout/AppShell";

export default function App() {
  return (
    <AuthProvider>
      <TooltipProvider>
        <ShadToaster />
        <SonnerToaster />
        <Router>
          <Routes>
            <Route path="/" element={<AppShell><LoginPage /></AppShell>} />
            <Route path="/auth/callback" element={<AppShell><AuthCallbackPage /></AppShell>} />
            <Route path="/dashboard" element={<AppShell className="pt-safe pb-safe px-lg md:px-xl lg:px-3xl"><DashboardPage /></AppShell>} />
            <Route path="/scan/:id" element={<AppShell><ScanPage /></AppShell>} />
            <Route path="/verify/:id" element={<AppShell className="pt-safe pb-safe px-lg md:px-xl lg:px-3xl"><VerifyPage /></AppShell>} />
            <Route path="/result" element={<AppShell className="pt-safe pb-safe px-lg md:px-xl lg:px-3xl"><ResultPage /></AppShell>} />
            <Route path="/teams" element={<AppShell className="pt-safe pb-safe px-lg md:px-xl lg:px-3xl"><TeamsPage /></AppShell>} />
            <Route path="/teams/:id" element={<AppShell className="pt-safe pb-safe px-lg md:px-xl lg:px-3xl"><TeamDetailPage /></AppShell>} />
          </Routes>
        </Router>
      </TooltipProvider>
    </AuthProvider>
  );
}
