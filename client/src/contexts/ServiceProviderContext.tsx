import { createContext, useContext, useState, ReactNode } from "react";
import { queryClient } from "@/lib/queryClient";

interface UserSession {
  id: number;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
  serviceProviderId?: string;
}

interface ServiceProviderContextType {
  currentSlot: string;
  setCurrentSlot: (slot: string) => void;
  getProviderName: () => string;
  getProviderFullName: () => string;
  selectedProvider: string | null;
  clearServiceProvider: () => void;
  setServiceProvider: (providerId: string, isAdmin?: boolean) => void;
  isAdmin: boolean;
  currentUser: UserSession | null;
  getUserDisplayName: () => string;
}

const ServiceProviderContext = createContext<ServiceProviderContextType | undefined>(undefined);

export function useServiceProvider() {
  const context = useContext(ServiceProviderContext);
  if (context === undefined) {
    throw new Error("useServiceProvider must be used within a ServiceProviderProvider");
  }
  return context;
}

interface ServiceProviderProviderProps {
  children: ReactNode;
}

export function ServiceProviderProvider({ children }: ServiceProviderProviderProps) {
  const [currentSlot, setCurrentSlot] = useState(() => {
    return localStorage.getItem('mepyd_selected_provider') || "";
  });
  const [selectedProvider, setSelectedProvider] = useState<string | null>(() => {
    return localStorage.getItem('mepyd_selected_provider');
  });
  const [isAdmin, setIsAdmin] = useState(() => {
    return localStorage.getItem('mepyd_is_admin') === 'true';
  });
  const [currentUser, setCurrentUser] = useState<UserSession | null>(() => {
    const userSession = localStorage.getItem('user_session');
    if (userSession) {
      try {
        return JSON.parse(userSession);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const getProviderName = () => {
    const providers: Record<string, string> = {
      coraasan: "CORAASAN",
      inapa: "INAPA", 
      coraavega: "CORAAVEGA",
      coaarom: "COAAROM",
      indhri: "INDHRI",
    };
    return providers[currentSlot] || "Prestadora";
  };

  const getProviderFullName = () => {
    const providers: Record<string, string> = {
      coraasan: "Corporación del Acueducto y Alcantarillado de Santiago",
      inapa: "Instituto Nacional de Aguas Potables y Alcantarillados",
      coraavega: "Corporación del Acueducto y Alcantarillado de La Vega",
      coaarom: "Corporación del Acueducto y Alcantarillado de La Romana",
      indhri: "Instituto Nacional de Recursos Hidráulicos",
    };
    return providers[currentSlot] || "Prestadora de Servicios";
  };

  const getUserDisplayName = () => {
    if (!currentUser) return "Usuario";
    
    // Try firstName + lastName first
    if (currentUser.firstName || currentUser.lastName) {
      return `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim();
    }
    
    // Fall back to username
    return currentUser.username || "Usuario";
  };

  const setServiceProvider = (providerId: string, adminStatus: boolean = false) => {
    setSelectedProvider(providerId);
    setCurrentSlot(providerId);
    setIsAdmin(adminStatus);
    localStorage.setItem('mepyd_selected_provider', providerId);
    localStorage.setItem('mepyd_is_admin', adminStatus.toString());
    
    // Invalidate all queries to refresh data for the new provider
    queryClient.invalidateQueries();
  };

  const clearServiceProvider = () => {
    setSelectedProvider(null);
    setCurrentSlot("");
    setIsAdmin(false);
    setCurrentUser(null);
    localStorage.removeItem('mepyd_selected_provider');
    localStorage.removeItem('mepyd_authenticated');
    localStorage.removeItem('mepyd_is_admin');
    localStorage.removeItem('user_session');
    
    // Invalidate all queries when logging out
    queryClient.invalidateQueries();
  };

  return (
    <ServiceProviderContext.Provider
      value={{
        currentSlot,
        setCurrentSlot,
        getProviderName,
        getProviderFullName,
        selectedProvider,
        clearServiceProvider,
        setServiceProvider,
        isAdmin,
        currentUser,
        getUserDisplayName,
      }}
    >
      {children}
    </ServiceProviderContext.Provider>
  );
}