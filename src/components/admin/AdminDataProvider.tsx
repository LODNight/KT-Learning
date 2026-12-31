'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { fetchAdminDataset, type AdminDataset } from '@/lib/firebase/adminData';

export interface AdminDataContextValue {
  dataset: AdminDataset | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const AdminDataContext = createContext<AdminDataContextValue | null>(null);

export function AdminDataProvider({ children }: { children: React.ReactNode }) {
  const [dataset, setDataset] = useState<AdminDataset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    if (mountedRef.current) {
      setIsLoading(true);
      setError(null);
    }

    try {
      const next = await fetchAdminDataset();
      if (mountedRef.current && seq === requestSeqRef.current) {
        setDataset(next);
      }
    } catch (err) {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setError(
          err instanceof Error && err.message.trim().length > 0
            ? err.message
            : 'Không thể tải dữ liệu quản trị. Vui lòng thử lại.'
        );
      }
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();
    return () => {
      mountedRef.current = false;
    };
  }, [refresh]);

  const value = useMemo<AdminDataContextValue>(
    () => ({ dataset, isLoading, error, refresh }),
    [dataset, isLoading, error, refresh]
  );

  return (
    <AdminDataContext.Provider value={value}>
      {children}
    </AdminDataContext.Provider>
  );
}

export function useAdminData(): AdminDataContextValue {
  const context = useContext(AdminDataContext);
  if (!context) {
    throw new Error('useAdminData phải được sử dụng bên trong AdminDataProvider.');
  }
  return context;
}
