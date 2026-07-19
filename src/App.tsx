import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import ResumeBuilder from "./pages/ResumeBuilder";
import ResumeAnalyzer from "./pages/ResumeAnalyzer";
import ResumeOptimizer from "./pages/ResumeOptimizer";
import MockInterview from "./pages/MockInterview";
import Profile from "./pages/Profile";
import RecruiterStudents from "./pages/RecruiterStudents";
import RecruiterJobs from "./pages/RecruiterJobs";
import AdminUsers from "./pages/AdminUsers";
import AdminAnalytics from "./pages/AdminAnalytics";
import AdminSettings from "./pages/AdminSettings";
import CodingChallenge from "./pages/CodingChallenge";
import AptitudeTest from "./pages/AptitudeTest";
import ResumeGenerator from "./pages/ResumeGenerator";
import CareerReport from "./pages/CareerReport";
import StudentJobs from "./pages/StudentJobs";
import StudentInternships from "./pages/StudentInternships";
import StudentSettings from "./pages/StudentSettings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function AuthRedirect({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<AuthRedirect><Auth /></AuthRedirect>} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/resume-builder" element={<ProtectedRoute allowedRoles={["student"]}><ResumeBuilder /></ProtectedRoute>} />
            <Route path="/resume-analyzer" element={<ProtectedRoute allowedRoles={["student"]}><ResumeAnalyzer /></ProtectedRoute>} />
            <Route path="/resume-optimizer" element={<ProtectedRoute allowedRoles={["student"]}><ResumeOptimizer /></ProtectedRoute>} />
            <Route path="/mock-interview" element={<ProtectedRoute allowedRoles={["student"]}><MockInterview /></ProtectedRoute>} />
            <Route path="/coding" element={<ProtectedRoute allowedRoles={["student"]}><CodingChallenge /></ProtectedRoute>} />
            <Route path="/aptitude" element={<ProtectedRoute allowedRoles={["student"]}><AptitudeTest /></ProtectedRoute>} />
            <Route path="/jobs" element={<ProtectedRoute allowedRoles={["student"]}><StudentJobs /></ProtectedRoute>} />
            <Route path="/internships" element={<ProtectedRoute allowedRoles={["student"]}><StudentInternships /></ProtectedRoute>} />
            {/* HireReadyAI Certificate: canonical /certificate, keep /resume-generator as backwards-compatible alias */}
            <Route path="/certificate" element={<ProtectedRoute allowedRoles={["student"]}><ResumeGenerator /></ProtectedRoute>} />
            <Route path="/resume-generator" element={<Navigate to="/certificate" replace />} />
            <Route path="/career-report" element={<ProtectedRoute allowedRoles={["student"]}><CareerReport /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute allowedRoles={["student"]}><StudentSettings /></ProtectedRoute>} />
            {/* Practice module removed — legacy path redirects to Dashboard so old bookmarks don't 404 */}
            <Route path="/practice" element={<Navigate to="/dashboard" replace />} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/recruiter/students" element={<ProtectedRoute allowedRoles={["recruiter", "admin"]}><RecruiterStudents /></ProtectedRoute>} />
            <Route path="/recruiter/jobs" element={<ProtectedRoute allowedRoles={["recruiter"]}><RecruiterJobs /></ProtectedRoute>} />
            <Route path="/admin/users" element={<ProtectedRoute allowedRoles={["admin"]}><AdminUsers /></ProtectedRoute>} />
            <Route path="/admin/analytics" element={<ProtectedRoute allowedRoles={["admin"]}><AdminAnalytics /></ProtectedRoute>} />
            <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={["admin"]}><AdminSettings /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
