import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  // Add serviceProviderId and activeProjectId to POST/PUT/PATCH requests
  let requestData = data;
  if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    const serviceProviderId = localStorage.getItem('mepyd_service_provider_id');
    const activeProjectId = localStorage.getItem('mepyd_active_project_id');
    
    if (typeof data === 'object') {
      requestData = { ...data as object };
      
      if (serviceProviderId) {
        (requestData as any).serviceProviderId = parseInt(serviceProviderId);
      }
      
      // Add project ID if there's an active project
      if (activeProjectId) {
        const parsedProjectId = parseInt(activeProjectId);
        
        // For geojson_layers, maps, and forms, use waterProjectId
        if (url.includes('/geojson-layers') || url.includes('/maps') || url.includes('/forms')) {
          if (!(requestData as any).waterProjectId) {
            (requestData as any).waterProjectId = parsedProjectId;
          }
        }
        // For indicators and other entities, use projectId
        else if (!(requestData as any).projectId) {
          (requestData as any).projectId = parsedProjectId;
        }
      }
    }
  }
  
  const res = await fetch(url, {
    method,
    headers: requestData ? { "Content-Type": "application/json" } : {},
    body: requestData ? JSON.stringify(requestData) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    let url = queryKey[0] as string;
    
    // Add serviceProviderId, isAdmin, and activeProjectId from localStorage
    const serviceProviderId = localStorage.getItem('mepyd_service_provider_id');
    const isAdmin = localStorage.getItem('mepyd_is_admin') === 'true';
    const activeProjectId = localStorage.getItem('mepyd_active_project_id');
    
    if (serviceProviderId || isAdmin || activeProjectId) {
      const urlObj = new URL(url, window.location.origin);
      
      // Always add serviceProviderId if available (admins can filter by provider too)
      if (serviceProviderId) {
        urlObj.searchParams.set('serviceProviderId', serviceProviderId);
      }
      
      // Add isAdmin flag
      urlObj.searchParams.set('isAdmin', isAdmin.toString());
      
      // Add active project ID if available
      if (activeProjectId) {
        urlObj.searchParams.set('activeProjectId', activeProjectId);
      }
      
      url = urlObj.pathname + urlObj.search;
    }
    
    const res = await fetch(url, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
