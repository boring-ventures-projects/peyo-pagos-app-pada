import { GeoInfo, geoService } from '@/app/services/geoService';
import { create } from 'zustand';

interface GeoState {
  geo: GeoInfo | null;
  loading: boolean;
  error: string | null;
  init: () => Promise<void>;
}

export const useGeoStore = create<GeoState>((set) => ({
  geo: null,
  loading: false,
  error: null,
  init: async () => {
    set({ loading: true, error: null });
    const res = await geoService.fetchGeoInfo();
    if (res.success && res.data) set({ geo: res.data, loading: false });
    else set({ error: res.error || 'Geo failed', loading: false });
  },
}));

export default useGeoStore;


