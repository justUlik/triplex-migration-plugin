import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { newComponents, oldComponents } from './catalog.js';
import { buildMigrationMap } from './matcher.js';

const OUTPUT_DIR = 'output';

function buildSimpleDictionary(migrationMap: ReturnType<typeof buildMigrationMap>) {
  return Object.fromEntries(
    migrationMap.entries.map((entry) => [
      entry.oldComponentName,
      entry.candidates.map((candidate) => candidate.newComponentName),
    ]),
  );
}

async function main() {
  const migrationMap = buildMigrationMap(oldComponents, newComponents);
  const simpleDictionary = buildSimpleDictionary(migrationMap);
  const needsReview = migrationMap.entries.filter((entry) => entry.needsReview);

  await mkdir(OUTPUT_DIR, { recursive: true });

  const fullOutputPath = path.join(OUTPUT_DIR, 'migration-map.json');
  const simpleOutputPath = path.join(OUTPUT_DIR, 'migration-map.simple.json');
  const needsReviewOutputPath = path.join(OUTPUT_DIR, 'needs-review.json');

  await writeFile(fullOutputPath, JSON.stringify(migrationMap, null, 2), 'utf-8');
  await writeFile(simpleOutputPath, JSON.stringify(simpleDictionary, null, 2), 'utf-8');
  await writeFile(needsReviewOutputPath, JSON.stringify(needsReview, null, 2), 'utf-8');

  console.log(`Full migration map saved to ${fullOutputPath}`);
  console.log(`Simple dictionary saved to ${simpleOutputPath}`);
  console.log(`Needs-review list saved to ${needsReviewOutputPath}`);

  console.log({
    total: migrationMap.entries.length,
    approved: migrationMap.entries.length - needsReview.length,
    needsReview: needsReview.length,
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});