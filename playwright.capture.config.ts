import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Captures for visual review: every section at rest and the middle of every transition.
export default defineConfig({ ...base, testDir: 'tests/visual', fullyParallel: false, workers: 1, timeout: 180000 });
