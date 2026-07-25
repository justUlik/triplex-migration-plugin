const WORD_REPLACEMENTS: Record<string, string> = {
    buttons: 'button',
    selects: 'select',
    sliders: 'slider',
    suggests: 'suggest',
    inputs: 'input',
    accordions: 'accordion',
    checkboxes: 'checkbox',
    radios: 'radio',
    tags: 'tag',
  };
  
  export function splitCamelCase(value: string): string {
    return value.replace(/([a-z])([A-Z])/g, '$1 $2');
  }
  
  export function normalizeComponentName(value: string): string {
    const withSpaces = splitCamelCase(value)
      .replace(/&/g, ' and ')
      .replace(/[_/-]/g, ' ')
      .replace(/[^\w\s]/g, ' ')
      .toLowerCase();
  
    return withSpaces
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => WORD_REPLACEMENTS[word] ?? word)
      .join(' ');
  }
  
  export function createComponentId(version: 'old' | 'new', displayName: string): string {
    return `${version}:${normalizeComponentName(displayName).replace(/\s+/g, '-')}`;
  }
  
  export function tokenizeComponentName(value: string): string[] {
    return normalizeComponentName(value).split(' ').filter(Boolean);
  }
  
  export function getNameSimilarity(left: string, right: string): number {
    const leftTokens = new Set(tokenizeComponentName(left));
    const rightTokens = new Set(tokenizeComponentName(right));
  
    if (leftTokens.size === 0 || rightTokens.size === 0) {
      return 0;
    }
  
    const intersection = [...leftTokens].filter((token) => rightTokens.has(token));
    const union = new Set([...leftTokens, ...rightTokens]);
  
    return intersection.length / union.size;
  }