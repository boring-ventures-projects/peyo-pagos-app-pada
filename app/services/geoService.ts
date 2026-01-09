export interface GeoInfo {
  countryCode: string;
  countryName: string;
  currency?: string;
}

export const geoService = {
  fetchGeoInfo: async (): Promise<{ success: boolean; data?: GeoInfo; error?: string }> => {
    try {
      const res = await fetch('https://ipapi.co/json/');
      if (!res.ok) return { success: false, error: `HTTP ${res.status}` };
      const j = await res.json();
      const data: GeoInfo = {
        countryCode: j.country || j.country_code || '',
        countryName: j.country_name || j.country || '',
        currency: j.currency || undefined,
      };
      return { success: true, data };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Network error' };
    }
  },
};

export default geoService;


