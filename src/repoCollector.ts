export type RepoComponent = {
    name: string;
    path: string;
    sourceUrl: string;
  };
  
  const STYLEGUIDIST_SECTIONS_URL =
    'https://raw.githubusercontent.com/SberBusiness/triplex/main/styleguidist/config/styleguidist.sections.config.js';
  
  function getComponentNameFromPath(componentPath: string): string {
    const fileName = componentPath.split('/').at(-1) ?? componentPath;
  
    return fileName.replace(/\.(tsx|ts)$/, '');
  }
  
  export async function collectRepoComponents(): Promise<RepoComponent[]> {
    const response = await fetch(STYLEGUIDIST_SECTIONS_URL);
  
    if (!response.ok) {
      throw new Error(`Failed to fetch repo config: ${response.status}`);
    }
  
    const source = await response.text();
  
    const matches = source.matchAll(/['"]\.\/(src\/components\/[^'"]+\.(?:tsx|ts))['"]/g);
  
    const components = [...matches].map((match) => {
      const path = match[1];
  
      return {
        name: getComponentNameFromPath(path),
        path,
        sourceUrl: `https://github.com/SberBusiness/triplex/blob/main/${path}`,
      };
    });
  
    const uniqueComponents = new Map<string, RepoComponent>();
  
    for (const component of components) {
      uniqueComponents.set(component.path, component);
    }
  
    return [...uniqueComponents.values()];
  }