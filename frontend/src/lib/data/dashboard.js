import { createContext, useContext } from 'react';

// The dashboard data (hotspots, alerts, overview), loaded once and shared.
export const DashboardContext = createContext(null);
export const useDashboard = () => useContext(DashboardContext);
