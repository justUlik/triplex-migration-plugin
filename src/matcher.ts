import type {
    ComponentCard,
    MatchType,
    MigrationCandidate,
    MigrationEntry,
    MigrationMap,
  } from './types.js';
  import { MigrationMapSchema } from './types.js';
  import { getNameSimilarity, normalizeComponentName } from './normalize.js';
  
  type ManualRule = {
    oldName: string;
    newNames: string[];
    matchType: MatchType;
    confidence: number;
    reason: string;
    needsReview?: boolean;
  };
  
  const MANUAL_RULES: ManualRule[] = [
    {
      oldName: 'Buttons',
      newNames: ['Button', 'Button Dropdown'],
      matchType: 'split',
      confidence: 0.95,
      reason: 'Old Buttons page contains Button and Button Dropdown variants.',
    },
    {
      oldName: 'Inputs',
      newNames: ['Text Field', 'Text Area Field', 'Number Field', 'Amount Field', 'Masked Field', 'SMS Field'],
      matchType: 'split',
      confidence: 0.95,
      reason: 'Old Inputs group was split into several field components in the new version.',
    },
    {
      oldName: 'Selects',
      newNames: ['Select Field'],
      matchType: 'rename',
      confidence: 0.95,
      reason: 'Selects was renamed to Select Field.',
    },
    {
      oldName: 'Multiselect',
      newNames: ['Multiselect Field'],
      matchType: 'rename',
      confidence: 0.95,
      reason: 'Multiselect was renamed to Multiselect Field.',
    },
    {
      oldName: 'Suggest',
      newNames: ['Suggest Field'],
      matchType: 'rename',
      confidence: 0.95,
      reason: 'Suggest was renamed to Suggest Field.',
    },
    {
      oldName: 'Sliders',
      newNames: ['Slider'],
      matchType: 'rename',
      confidence: 0.95,
      reason: 'Plural Sliders became singular Slider.',
    },
    {
      oldName: 'Date and Month Year Pickers',
      newNames: ['Date and Month Year Fields'],
      matchType: 'rename',
      confidence: 0.9,
      reason: 'Picker naming changed to Field naming.',
    },
    {
      oldName: 'Date Ranges',
      newNames: ['Date Range Fields'],
      matchType: 'rename',
      confidence: 0.9,
      reason: 'Date range component moved to Field naming.',
    },
    {
      oldName: 'Ordered&Unordered List',
      newNames: ['Ordered&Unordered List'],
      matchType: 'exact',
      confidence: 1,
      reason: 'Component name is unchanged.',
    },
    {
      oldName: 'GhostTab',
      newNames: ['Ghost Tab'],
      matchType: 'rename',
      confidence: 1,
      reason: 'Only spacing changed in the component name.',
    },
    {
      oldName: 'Context Footer',
      newNames: ['Feature Context Footer'],
      matchType: 'rename',
      confidence: 0.85,
      reason: 'New version adds Feature prefix to Context Footer.',
    },
    {
      oldName: 'Bubble',
      newNames: ['Assistant Bubble', 'Bubbles'],
      matchType: 'manual',
      confidence: 0.55,
      reason: 'Bubble may map either to Giga Assistant Bubble or Online Chat Bubbles.',
      needsReview: true,
    },
    {
      oldName: 'Smart Helpbox',
      newNames: ['Helpbox'],
      matchType: 'manual',
      confidence: 0.65,
      reason: 'Names are semantically close, but the role should be checked manually.',
      needsReview: true,
    },
  ];
  
  function findManualRule(oldComponent: ComponentCard): ManualRule | undefined {
    const oldNormalizedName = normalizeComponentName(oldComponent.displayName);
  
    return MANUAL_RULES.find((rule) => {
      return normalizeComponentName(rule.oldName) === oldNormalizedName;
    });
  }
  
  function findNewComponentByName(
    newComponents: ComponentCard[],
    displayName: string,
  ): ComponentCard | undefined {
    const normalized = normalizeComponentName(displayName);
  
    return newComponents.find((component) => component.normalizedName === normalized);
  }
  
  function createCandidate(
    newComponent: ComponentCard,
    confidence: number,
    matchType: MatchType,
    reason: string,
  ): MigrationCandidate {
    return {
      newComponentId: newComponent.id,
      newComponentName: newComponent.displayName,
      confidence,
      matchType,
      reason,
    };
  }
  
  function matchByManualRule(
    oldComponent: ComponentCard,
    newComponents: ComponentCard[],
    rule: ManualRule,
  ): MigrationEntry {
    const candidates = rule.newNames
      .map((newName) => findNewComponentByName(newComponents, newName))
      .filter((component): component is ComponentCard => Boolean(component))
      .map((newComponent) =>
        createCandidate(newComponent, rule.confidence, rule.matchType, rule.reason),
      );
  
    return {
      oldComponentId: oldComponent.id,
      oldComponentName: oldComponent.displayName,
      oldTechnicalComponents: oldComponent.technicalNames,
      candidates,
      needsReview: rule.needsReview ?? candidates.length === 0,
      sources: oldComponent.sources,
    };
  }
  
  function matchAutomatically(
    oldComponent: ComponentCard,
    newComponents: ComponentCard[],
  ): MigrationEntry {
    const exactMatch = newComponents.find(
      (newComponent) => newComponent.normalizedName === oldComponent.normalizedName,
    );
  
    if (exactMatch) {
      return {
        oldComponentId: oldComponent.id,
        oldComponentName: oldComponent.displayName,
        oldTechnicalComponents: oldComponent.technicalNames,
        candidates: [
          createCandidate(exactMatch, 1, 'exact', 'Normalized component names are identical.'),
        ],
        needsReview: false,
        sources: oldComponent.sources,
      };
    }
  
    const similarCandidates = newComponents
      .map((newComponent) => ({
        component: newComponent,
        score: getNameSimilarity(oldComponent.displayName, newComponent.displayName),
      }))
      .filter(({ score }) => score >= 0.5)
      .sort((left, right) => right.score - left.score)
      .slice(0, 3)
      .map(({ component, score }) =>
        createCandidate(
          component,
          Number(score.toFixed(2)),
          'similar',
          'Component names have overlapping normalized tokens.',
        ),
      );
  
    return {
      oldComponentId: oldComponent.id,
      oldComponentName: oldComponent.displayName,
      oldTechnicalComponents: oldComponent.technicalNames,
      candidates: similarCandidates,
      needsReview: true,
      sources: oldComponent.sources,
    };
  }
  
  export function buildMigrationMap(
    oldComponents: ComponentCard[],
    newComponents: ComponentCard[],
  ): MigrationMap {
    const entries = oldComponents.map((oldComponent) => {
      const manualRule = findManualRule(oldComponent);
  
      if (manualRule) {
        return matchByManualRule(oldComponent, newComponents, manualRule);
      }
  
      return matchAutomatically(oldComponent, newComponents);
    });
  
    return MigrationMapSchema.parse({
      generatedAt: new Date().toISOString(),
      entries,
    });
  }