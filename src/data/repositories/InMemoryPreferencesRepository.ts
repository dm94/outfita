import type { Preferences, PreferencesRepository } from './preferencesRepository';

export function createInMemoryPreferencesRepository(): PreferencesRepository {
  let prefs: Preferences | null = null;
  return {
    async getPreferences(): Promise<Preferences | null> {
      return prefs;
    },
    async savePreferences(next: Preferences): Promise<void> {
      prefs = next;
    },
  };
}
