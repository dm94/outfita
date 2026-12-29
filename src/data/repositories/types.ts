// Per the architecture rule (docs/architecture/00-architecture.md):

// the **interfaces** live here under `@/data/repositories` so the UI has a
// single import line and stays decoupled from the storage backend.

import type { AppSettings, Garment, Outfit } from '../../domain/types';

export interface GarmentRepository {
  list(): Promise<readonly Garment[]>;

  getById(id: string): Promise<Garment | null>;

  save(garment: Garment): Promise<void>;

  remove(id: string): Promise<void>;
}

export interface OutfitRepository {
  list(): Promise<readonly Outfit[]>;

  getById(id: string): Promise<Outfit | null>;

  save(outfit: Outfit): Promise<void>;

  remove(id: string): Promise<void>;
}

export interface SettingsRepository {
  get(): Promise<AppSettings>;

  save(settings: AppSettings): Promise<void>;
}
