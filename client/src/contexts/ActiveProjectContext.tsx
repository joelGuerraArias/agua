import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { queryClient } from '@/lib/queryClient';

interface ActiveProjectContextType {
  activeProjectId: number | null;
  activeProjectName: string | null;
  setActiveProject: (id: number | null, name: string | null) => void;
  clearActiveProject: () => void;
}

const ActiveProjectContext = createContext<ActiveProjectContextType | undefined>(undefined);

export function ActiveProjectProvider({ children }: { children: ReactNode }) {
  const [activeProjectId, setActiveProjectId] = useState<number | null>(() => {
    // First try to get from URL (if on project-analysis page)
    if (window.location.pathname === '/project-analysis') {
      const params = new URLSearchParams(window.location.search);
      const urlId = params.get('id');
      if (urlId) {
        const id = parseInt(urlId);
        // Update localStorage to match URL
        localStorage.setItem('mepyd_active_project_id', id.toString());
        return id;
      }
    }
    
    // Otherwise use localStorage
    const saved = localStorage.getItem('mepyd_active_project_id');
    return saved ? parseInt(saved) : null;
  });
  
  const [activeProjectName, setActiveProjectName] = useState<string | null>(() => {
    return localStorage.getItem('mepyd_active_project_name');
  });

  const setActiveProject = (id: number | null, name: string | null) => {
    setActiveProjectId(id);
    setActiveProjectName(name);
    
    if (id !== null && name !== null) {
      localStorage.setItem('mepyd_active_project_id', id.toString());
      localStorage.setItem('mepyd_active_project_name', name);
    } else {
      localStorage.removeItem('mepyd_active_project_id');
      localStorage.removeItem('mepyd_active_project_name');
    }

    // Invalidate all queries that depend on activeProjectId
    queryClient.invalidateQueries({ queryKey: ['/api/indicators'] });
    queryClient.invalidateQueries({ queryKey: ['/api/expenses'] });
    queryClient.invalidateQueries({ queryKey: ['/api/forms'] });
    queryClient.invalidateQueries({ queryKey: ['/api/data-imports'] });
    queryClient.invalidateQueries({ queryKey: ['/api/geojson-layers'] });
    queryClient.invalidateQueries({ queryKey: ['/api/maps'] });
    queryClient.invalidateQueries({ queryKey: ['/api/project-progress'] });
    queryClient.invalidateQueries({ queryKey: ['/api/messages/unread-count'] });
    queryClient.invalidateQueries({ queryKey: ['/api/mentions/unread-count'] });
    queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
  };

  const clearActiveProject = () => {
    setActiveProjectId(null);
    setActiveProjectName(null);
    localStorage.removeItem('mepyd_active_project_id');
    localStorage.removeItem('mepyd_active_project_name');

    // Invalidate all queries when clearing active project
    queryClient.invalidateQueries({ queryKey: ['/api/indicators'] });
    queryClient.invalidateQueries({ queryKey: ['/api/expenses'] });
    queryClient.invalidateQueries({ queryKey: ['/api/forms'] });
    queryClient.invalidateQueries({ queryKey: ['/api/data-imports'] });
    queryClient.invalidateQueries({ queryKey: ['/api/geojson-layers'] });
    queryClient.invalidateQueries({ queryKey: ['/api/maps'] });
    queryClient.invalidateQueries({ queryKey: ['/api/project-progress'] });
    queryClient.invalidateQueries({ queryKey: ['/api/messages/unread-count'] });
    queryClient.invalidateQueries({ queryKey: ['/api/mentions/unread-count'] });
    queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
  };

  return (
    <ActiveProjectContext.Provider value={{ activeProjectId, activeProjectName, setActiveProject, clearActiveProject }}>
      {children}
    </ActiveProjectContext.Provider>
  );
}

export function useActiveProject() {
  const context = useContext(ActiveProjectContext);
  if (context === undefined) {
    throw new Error('useActiveProject must be used within an ActiveProjectProvider');
  }
  return context;
}
