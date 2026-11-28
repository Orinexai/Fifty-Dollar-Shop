import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storeApi } from '../services/api';
import type { SocialLinksConfig, StoreSettingsConfig } from '../types/woocommerce';

export const DEFAULT_FRONTEND_SOCIAL_CONFIG: SocialLinksConfig = {
  instagram: 'https://instagram.com/fiftydollarshop',
  facebook: 'https://facebook.com/fiftydollarshop',
  youtube: 'https://youtube.com/@fiftydollarshop',
  tiktok: 'https://tiktok.com/@fiftydollarshop',
  twitter: 'https://x.com/fiftydollarshop',
  whatsapp: 'https://wa.me/61400000050',
  pinterest: 'https://pinterest.com/fiftydollarshop',
  communityTag: '@fiftydollarshop',
  communityHashtag: '#ArtOfBetterLiving',
  communityDescription:
    'Curated essentials across Electronics, Fashion, and Home & Living — selected for quiet materiality, architectural clarity, and enduring daily utility.',
  updatedAt: '',
};

export const DEFAULT_FRONTEND_STORE_SETTINGS: StoreSettingsConfig = {
  baseCurrency: 'AUD',
  autoGenerateAwb: true,
  updatedAt: '',
};

interface StoreConfigState {
  socialConfig: SocialLinksConfig;
  settings: StoreSettingsConfig;
  hydrated: boolean;
  setSocialConfig: (next: SocialLinksConfig) => void;
  setStoreSettings: (next: StoreSettingsConfig) => void;
  resetSocialConfig: () => void;
  hydrate: () => Promise<void>;
}

export const useStoreConfigStore = create<StoreConfigState>()(
  persist(
    (set) => ({
      socialConfig: DEFAULT_FRONTEND_SOCIAL_CONFIG,
      settings: DEFAULT_FRONTEND_STORE_SETTINGS,
      hydrated: false,
      setSocialConfig: (next) => set({ socialConfig: next }),
      setStoreSettings: (next) => set({ settings: next }),
      resetSocialConfig: () =>
        set({
          socialConfig: {
            ...DEFAULT_FRONTEND_SOCIAL_CONFIG,
            updatedAt: new Date().toISOString(),
          },
        }),
      hydrate: async () => {
        try {
          const data = await storeApi.getConfig();
          set({
            socialConfig: data.socialConfig,
            settings: data.settings,
            hydrated: true,
          });
        } catch {
          set({ hydrated: true });
        }
      },
    }),
    {
      name: 'fds-store-config',
      partialize: (state) => ({
        socialConfig: state.socialConfig,
        settings: state.settings,
      }),
    }
  )
);
