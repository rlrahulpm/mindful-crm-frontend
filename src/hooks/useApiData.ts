import { useState, useEffect, useCallback, useRef } from 'react';
import { AxiosError } from 'axios';

interface UseApiDataOptions {
  cacheTime?: number;
  refetchInterval?: number;
  enabled?: boolean;
}

interface UseApiDataResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  mutate: (newData: T) => void;
}

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cache = new Map<string, CacheEntry<any>>();

export function useApiData<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: UseApiDataOptions = {}
): UseApiDataResult<T> {
  const {
    cacheTime = 5 * 60 * 1000,
    refetchInterval,
    enabled = true
  } = options;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const mountedRef = useRef(true);

  const fetchData = useCallback(async (useCache = true) => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    try {
      if (useCache && cache.has(key)) {
        const cached = cache.get(key)!;
        const isValid = Date.now() - cached.timestamp < cacheTime;
        
        if (isValid) {
          setData(cached.data);
          setLoading(false);
          setError(null);
          return;
        }
      }

      setLoading(true);
      setError(null);
      
      const result = await fetcher();
      
      if (mountedRef.current) {
        cache.set(key, { data: result, timestamp: Date.now() });
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (mountedRef.current) {
        const axiosError = err as AxiosError;
        const errorMessage = (axiosError.response?.data as any)?.message || 
                           axiosError.message || 
                           'An unexpected error occurred';
        setError(errorMessage);
        
        if (process.env.REACT_APP_ENABLE_DEBUG === 'true') {
          console.error(`useApiData error for key ${key}:`, err);
        }
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [key, fetcher, cacheTime, enabled]);

  const refetch = useCallback(async () => {
    await fetchData(false);
  }, [fetchData]);

  const mutate = useCallback((newData: T) => {
    setData(newData);
    cache.set(key, { data: newData, timestamp: Date.now() });
  }, [key]);

  useEffect(() => {
    mountedRef.current = true;
    void fetchData();

    if (refetchInterval) {
      intervalRef.current = setInterval(() => {
        void fetchData(false);
      }, refetchInterval);
    }

    return () => {
      mountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [fetchData, refetchInterval]);

  return { data, loading, error, refetch, mutate };
}

export function invalidateCache(key?: string) {
  if (key) {
    cache.delete(key);
  } else {
    cache.clear();
  }
}

export function preloadData<T>(key: string, data: T) {
  cache.set(key, { data, timestamp: Date.now() });
}