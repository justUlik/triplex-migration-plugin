import * as cheerio from 'cheerio';

import { newComponents, oldComponents } from './catalog.js';

export type DocsComponentLink = {
  version: 'old' | 'new';
  name: string;
  url: string;
  category?: string;
  source: 'html' | 'catalog-fallback';
};

type CollectDocsOptions = {
  version: 'old' | 'new';
  baseUrl: string;
};

function extractCategoryFromUrl(url: string): string | undefined {
  const marker = '/Components/';
  const markerIndex = url.indexOf(marker);

  if (markerIndex === -1) {
    return undefined;
  }

  const rest = url.slice(markerIndex + marker.length);
  const parts = rest.split('/').filter(Boolean);

  return parts.length > 1 ? parts.slice(0, -1).join('/') : undefined;
}

function collectFromCatalogFallback({
  version,
  baseUrl,
}: CollectDocsOptions): DocsComponentLink[] {
  const components = version === 'old' ? oldComponents : newComponents;

  return components.map((component) => ({
    version,
    name: component.displayName,
    url: baseUrl,
    category: component.category,
    source: 'catalog-fallback',
  }));
}

export async function collectDocsComponents(
  options: CollectDocsOptions,
): Promise<DocsComponentLink[]> {
  const iframeUrl = `${options.baseUrl}/iframe.html`;
  const response = await fetch(iframeUrl);

  if (!response.ok) {
    return collectFromCatalogFallback(options);
  }

  const html = await response.text();
  const $ = cheerio.load(html);
  const result = new Map<string, DocsComponentLink>();

  $('a').each((_, element) => {
    const name = $(element).text().trim().replace(/\s+/g, ' ');
    const href = $(element).attr('href');

    if (!name || !href || !href.includes('/Components/')) {
      return;
    }

    const url = new URL(href, options.baseUrl).toString();

    result.set(`${options.version}:${name}:${url}`, {
      version: options.version,
      name,
      url,
      category: extractCategoryFromUrl(url),
      source: 'html',
    });
  });

  if (result.size === 0) {
    return collectFromCatalogFallback(options);
  }

  return [...result.values()];
}