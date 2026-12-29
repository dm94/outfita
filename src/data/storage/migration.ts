import { CURRENT_VERSION } from './keys';

export interface MigrationStep {
  readonly from: string;
  readonly to: string;
  readonly run: (storage: MigrationStorage) => Promise<void>;
}

export interface MigrationStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const MIGRATIONS: readonly MigrationStep[] = [] as const;

export async function runMigrations(storage: MigrationStorage): Promise<void> {
  for (const step of MIGRATIONS) {
    if (step.to === CURRENT_VERSION) {
      await step.run(storage);
    }
  }
}
