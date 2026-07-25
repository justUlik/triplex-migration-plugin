import Fastify from 'fastify';

import { collectDocsComponents } from './docsCollector.js';
import {
    analyzeSources,
    generateMigrationMap,
    generateNeedsReviewList,
    generateSimpleDictionary,
  } from './generator.js';

import { collectRepoComponents } from './repoCollector.js';

const OLD_DOCS_URL = 'https://triplex-design.ru/ru/Web';
const NEW_DOCS_URL = 'https://triplex-design.ru/next/ru/Web';

const server = Fastify({
  logger: true,
});

server.get('/health', async () => {
  return {
    status: 'ok',
  };
});

server.get('/components/docs', async () => {
  const [oldComponentsFromDocs, newComponentsFromDocs] = await Promise.all([
    collectDocsComponents({
      version: 'old',
      baseUrl: OLD_DOCS_URL,
    }),
    collectDocsComponents({
      version: 'new',
      baseUrl: NEW_DOCS_URL,
    }),
  ]);

  return {
    old: oldComponentsFromDocs,
    new: newComponentsFromDocs,
  };
});

server.get('/components/repo', async () => {
    const components = await collectRepoComponents();
  
    return {
      source: 'github',
      total: components.length,
      components,
    };
  });

server.get('/migration-map', async () => {
  return generateMigrationMap();
});

server.get('/migration-map/simple', async () => {
  return generateSimpleDictionary();
});

server.get('/migration-map/needs-review', async () => {
  return generateNeedsReviewList();
});

server.get('/analyze', async () => {
    return analyzeSources();
  });

async function main() {
  await server.listen({
    port: 3000,
    host: '0.0.0.0',
  });
}

main().catch((error) => {
  server.log.error(error);
  process.exit(1);
});