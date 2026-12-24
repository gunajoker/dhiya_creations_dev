import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../lib/api.js';

const SettingsContext = createContext(null);
export const useSettings = () => useContext(SettingsContext);

const fallback = { storeName: 'Store', tagline: '', logoUrl: '', primaryColor: '#2563eb', currencySymbol: '₹', deliveryFee: 0, supportText: '', bannerIntervalSeconds: 5 };

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(fallback);

  const reload = useCallback(() => api('/settings').then(setSettings).catch(() => {}), []);
  useEffect(() => { reload(); }, [reload]);

  // Apply branding from the admin-editable settings.
  useEffect(() => {
    document.documentElement.style.setProperty('--primary', settings.primaryColor);
    document.title = settings.storeName;
  }, [settings]);

  const money = (n) =>
    settings.currencySymbol + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return <SettingsContext.Provider value={{ settings, setSettings, reload, money }}>{children}</SettingsContext.Provider>;
}
