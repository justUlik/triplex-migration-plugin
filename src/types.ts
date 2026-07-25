import { z } from 'zod';

export const ComponentVersionSchema = z.enum(['old', 'new']);

export const ComponentSourceSchema = z.object({
  type: z.enum(['docs', 'repo']),
  url: z.string().optional(),
  path: z.string().optional(),
});

export const ComponentCardSchema = z.object({
  id: z.string(),
  version: ComponentVersionSchema,
  displayName: z.string(),
  normalizedName: z.string(),
  category: z.string().optional(),
  technicalNames: z.array(z.string()).default([]),
  description: z.string().optional(),
  sources: z.array(ComponentSourceSchema).default([]),
});

export const MatchTypeSchema = z.enum([
  'exact',
  'rename',
  'split',
  'merge',
  'similar',
  'manual',
]);

export const MigrationCandidateSchema = z.object({
  newComponentId: z.string(),
  newComponentName: z.string(),
  confidence: z.number().min(0).max(1),
  matchType: MatchTypeSchema,
  reason: z.string(),
});

export const MigrationEntrySchema = z.object({
  oldComponentId: z.string(),
  oldComponentName: z.string(),
  oldTechnicalComponents: z.array(z.string()).default([]),
  candidates: z.array(MigrationCandidateSchema),
  needsReview: z.boolean(),
  sources: z.array(ComponentSourceSchema).default([]),
});

export const MigrationMapSchema = z.object({
  generatedAt: z.string(),
  entries: z.array(MigrationEntrySchema),
});

export type ComponentVersion = z.infer<typeof ComponentVersionSchema>;
export type ComponentSource = z.infer<typeof ComponentSourceSchema>;
export type ComponentCard = z.infer<typeof ComponentCardSchema>;
export type MatchType = z.infer<typeof MatchTypeSchema>;
export type MigrationCandidate = z.infer<typeof MigrationCandidateSchema>;
export type MigrationEntry = z.infer<typeof MigrationEntrySchema>;
export type MigrationMap = z.infer<typeof MigrationMapSchema>;