import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';

// Simple in-memory cache
const cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 30000; // 30 seconds

export function useWeighments(filters?: any) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchData = useCallback(async () => {
    const cacheKey = JSON.stringify({ type: 'weighments', filters });
    const cached = cache.get(cacheKey);

    // Return cached data if still valid
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      setData(cached.data);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Cancel previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const records = await api.getWeighments(filters);
      
      setData(records);
      cache.set(cacheKey, { data: records, timestamp: Date.now() });
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setError(err);
      }
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchData();

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchData]);

  const refetch = useCallback(() => {
    // Invalidate cache
    const cacheKey = JSON.stringify({ type: 'weighments', filters });
    cache.delete(cacheKey);
    fetchData();
  }, [fetchData, filters]);

  return { data, loading, error, refetch };
}

export function useDashboardStats() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchStats = useCallback(async () => {
    const cached = cache.get('dashboard-stats');

    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      setStats(cached.data);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const data = await api.getDashboardStats();
      setStats(data);
      cache.set('dashboard-stats', { data, timestamp: Date.now() });
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return { stats, loading, error, refetch: fetchStats };
}

export function useSettings() {
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchSettings = useCallback(async () => {
    const cached = cache.get('settings');

    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      setSettings(cached.data);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const data = await api.getSettings();
      setSettings(data);
      cache.set('settings', { data, timestamp: Date.now() });
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  const updateSettings = useCallback(async (newSettings: any) => {
    try {
      setSaving(true);
      await api.updateSettings(newSettings);
      setSettings(newSettings);
      cache.set('settings', { data: newSettings, timestamp: Date.now() });
      return true;
    } catch (err) {
      setError(err as Error);
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  return { settings, loading, saving, error, updateSettings, refetch: fetchSettings };
}

// Debounce hook
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

// Clear all cache
export function clearCache() {
  cache.clear();
}

// Clear specific cache entry
export function clearCacheKey(key: string) {
  cache.delete(key);
}
