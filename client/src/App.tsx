import { useState, useEffect, useRef } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ServiceProviderProvider, useServiceProvider } from "@/contexts/ServiceProviderContext";
import { ActiveProjectProvider } from "@/contexts/ActiveProjectContext";
import LandingPage from "@/pages/landing";
import ServiceProviderSelection from "@/pages/service-provider-selection";
import Login from "@/pages/login";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import FormBuilder from "@/pages/form-builder";
import DataCollection from "@/pages/data-collection";
import FormSubmission from "@/pages/form-submission";
import MapboxMaps from "@/pages/mapbox-maps";
import MapsPage from "@/pages/maps";
import Reports from "@/pages/reports";
import AutoReports from "@/pages/auto-reports";
import Chatbot from "@/pages/chatbot";
import UserManagement from "@/pages/user-management";
import AuditSecurity from "@/pages/audit-security";
import MarcoLogico from "@/pages/marco-logico";
import MarcoLogicoKanban from "@/pages/marco-logico-kanban";
import MarcoEjecucionSimple from "@/pages/marco-ejecucion-simple";
import AdminPanel from "@/pages/admin-panel";
import UserManagementEnhanced from "@/pages/user-management-enhanced";
import WaterProjects from "@/pages/water-projects";
import ProjectAnalysis from "@/pages/project-analysis";
import KoboImport from "@/pages/kobo-import";
import SheetImport from "@/pages/sheet-import";
import IndicatorsTree from "@/pages/indicators-tree";
import MessagesPage from "@/pages/messages";
import UserProfile from "@/pages/user-profile";
import Navbar from "@/components/navbar";

function AppRouter() {
  const [location, setLocation] = useLocation();
  const { selectedProvider, clearServiceProvider, setServiceProvider } = useServiceProvider();
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('mepyd_authenticated') === 'true';
  });
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const prevProviderRef = useRef<string | null>(null);

  // Navigate to home when service provider changes
  useEffect(() => {
    if (isAuthenticated && selectedProvider) {
      // If provider changed and we're not on home, redirect to home
      if (prevProviderRef.current !== null && prevProviderRef.current !== selectedProvider && location !== "/") {
        setLocation("/");
      }
      prevProviderRef.current = selectedProvider;
    }
  }, [selectedProvider, isAuthenticated, location, setLocation]);

  const handleProviderSelect = (providerId: string, isAdmin: boolean = false) => {
    setServiceProvider(providerId, isAdmin);
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
    localStorage.setItem('mepyd_authenticated', 'true');
    // Redirect to home after login
    setLocation('/');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    clearServiceProvider(); // Clear provider and auth data
  };

  const handleBackToProviderSelection = () => {
    setIsAuthenticated(false);
    clearServiceProvider();
    setShowForgotPassword(false);
    setShowResetPassword(false);
  };

  const handleBackToLogin = () => {
    setShowForgotPassword(false);
    setShowResetPassword(false);
  };

  // Step 0: Landing Page (only show on root path)
  if (location === "/" && !selectedProvider && !isAuthenticated) {
    return <LandingPage />;
  }

  // Step 1: Service Provider Selection
  if (!selectedProvider) {
    return <ServiceProviderSelection onProviderSelect={handleProviderSelect} />;
  }

  // Step 2a: Forgot Password Flow
  if (showForgotPassword) {
    return <ForgotPassword onBack={handleBackToLogin} />;
  }

  // Step 2b: Reset Password Flow
  if (showResetPassword) {
    return (
      <ResetPassword 
        onBack={handleBackToLogin} 
        onSuccess={handleBackToLogin}
      />
    );
  }

  // Step 2c: Authentication for selected provider
  if (!isAuthenticated) {
    return (
      <Login 
        onLogin={handleLogin} 
        onBack={handleBackToProviderSelection}
        onForgotPassword={() => setShowForgotPassword(true)}
        onResetPassword={() => setShowResetPassword(true)}
      />
    );
  }

  // Step 3: Main application with provider context
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar onLogout={handleLogout} />
      <main className="w-full flex-1">
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/form-builder" component={FormBuilder} />
          <Route path="/data-collection" component={DataCollection} />
          <Route path="/form-submission" component={FormSubmission} />
          <Route path="/form/:id" component={FormSubmission} />
          <Route path="/kobo-import" component={KoboImport} />
          <Route path="/sheet-import" component={SheetImport} />
          <Route path="/maps" component={MapsPage} />
          <Route path="/reports" component={Reports} />
          <Route path="/auto-reports" component={AutoReports} />
          <Route path="/chatbot" component={Chatbot} />
          <Route path="/marco-logico" component={MarcoLogicoKanban} />
          <Route path="/marco-ejecucion" component={MarcoEjecucionSimple} />
          <Route path="/indicators-tree" component={IndicatorsTree} />
          <Route path="/water-projects" component={WaterProjects} />
          <Route path="/project-analysis" component={ProjectAnalysis} />
          <Route path="/messages" component={MessagesPage} />
          <Route path="/profile" component={UserProfile} />
          <Route path="/admin/panel" component={AdminPanel} />
          <Route path="/admin/users" component={UserManagement} />
          <Route path="/admin/users-enhanced" component={UserManagementEnhanced} />
          <Route path="/admin/audit" component={AuditSecurity} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <footer className="bg-blue-600 text-white py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-sm">
            PM•ProjectManager un Producto de FGJ Software• V 1.1
          </p>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ServiceProviderProvider>
          <ActiveProjectProvider>
            <AppRouter />
            <Toaster />
          </ActiveProjectProvider>
        </ServiceProviderProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
