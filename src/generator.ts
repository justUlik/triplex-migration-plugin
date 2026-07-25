import { collectDocsComponents } from './docsCollector.js';
import { collectRepoComponents } from './repoCollector.js';
import { newComponents, oldComponents } from './catalog.js';
import { buildMigrationMap } from './matcher.js';

const OLD_DOCS_URL = 'https://triplex-design.ru/ru/Web';
const NEW_DOCS_URL = 'https://triplex-design.ru/next/ru/Web';

export function generateMigrationMap() {
  return buildMigrationMap(oldComponents, newComponents);
}

export function generateSimpleDictionary() {
  const migrationMap = generateMigrationMap();

  return Object.fromEntries(
    migrationMap.entries.map((entry) => [
      entry.oldComponentName,
      entry.candidates.map((candidate) => candidate.newComponentName),
    ]),
  );
}

export function generateNeedsReviewList() {
  const migrationMap = generateMigrationMap();

  return migrationMap.entries.filter((entry) => entry.needsReview);
}

export async function analyzeSources() {
  const [oldDocsComponents, newDocsComponents, repoComponents] = await Promise.all([
    collectDocsComponents({
      version: 'old',
      baseUrl: OLD_DOCS_URL,
    }),
    collectDocsComponents({
      version: 'new',
      baseUrl: NEW_DOCS_URL,
    }),
    collectRepoComponents(),
  ]);

  const migrationMap = generateMigrationMap();
  const simpleDictionary = generateSimpleDictionary();
  const needsReview = generateNeedsReviewList();

  return {
    sources: {
      oldDocsComponents,
      newDocsComponents,
      repoComponents,
    },
    migrationMap,
    simpleDictionary,
    needsReview,
    summary: {
      oldDocsComponents: oldDocsComponents.length,
      newDocsComponents: newDocsComponents.length,
      repoComponents: repoComponents.length,
      migrationEntries: migrationMap.entries.length,
      approved: migrationMap.entries.length - needsReview.length,
      needsReview: needsReview.length,
    },
  };
}