import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';

export const TOAST_DURATION_MS = 2500;

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [practiceEntries, setPracticeEntries] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const toastIdRef = useRef(0);

  const showToast = useCallback((message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, TOAST_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const refreshAll = useCallback(async () => {
    const [apps, practice] = await Promise.all([api.get('/applications'), api.get('/practice')]);
    setApplications(apps.applications);
    setPracticeEntries(practice.entries);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (user) refreshAll().catch(() => setLoaded(true));
    else {
      setApplications([]);
      setPracticeEntries([]);
      setLoaded(false);
    }
  }, [user, refreshAll]);

  const createApplication = useCallback(async (data) => {
    const res = await api.post('/applications', data);
    setApplications((prev) => [res.application, ...prev]);
    showToast('Saved');
    return res.application;
  }, [showToast]);

  const updateApplication = useCallback(async (id, patch) => {
    const res = await api.patch(`/applications/${id}`, patch);
    setApplications((prev) => prev.map((a) => (a.id === id ? res.application : a)));
    showToast('Saved');
    return res.application;
  }, [showToast]);

  const deleteApplication = useCallback(async (id) => {
    await api.del(`/applications/${id}`);
    setApplications((prev) => prev.filter((a) => a.id !== id));
    showToast('Deleted');
  }, [showToast]);

  const upsertPractice = useCallback(async (date, data) => {
    const res = await api.put(`/practice/${date}`, data);
    setPracticeEntries((prev) => [...prev.filter((e) => e.date !== date), res.entry]);
    return res.entry;
  }, []);

  const deletePractice = useCallback(async (date) => {
    await api.del(`/practice/${date}`);
    setPracticeEntries((prev) => prev.filter((e) => e.date !== date));
  }, []);

  return (
    <DataContext.Provider
      value={{
        applications,
        practiceEntries,
        loaded,
        toast,
        refreshAll,
        createApplication,
        updateApplication,
        deleteApplication,
        upsertPractice,
        deletePractice,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
