import { z } from 'zod';

export const FINDING_CATEGORIES = [
  'project_objective',
  'target_users',
  'deliverables',
  'features',
  'platform',
  'design_preferences',
  'constraints',
  'budget',
  'deadline',
  'content_requirements',
  'responsibilities',
  'integrations',
  'acceptance_criteria',
  'dependencies',
  'explicit_exclusions',
];

export const FINDING_STATUSES = ['Confirmed', 'Unclear', 'Missing'];
export const FINDING_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
export const SCOPE_DISPOSITIONS = ['in_scope', 'excluded', 'future_option', 'needs_clarification'];
export const PROVENANCES = ['original_request', 'manual_edit', 'client_confirmed_answer'];

export const AnalyzeRequestSchema = z.object({
  text: z
    .string({ required_error: 'Project request text is required.' })
    .transform((s) => s.trim())
    .refine((s) => s.length > 0, 'Please enter a project request to analyse.')
    .refine((s) => s.length <= 10000, 'Project request must be 10,000 characters or fewer.'),
  mode: z.enum(['auto', 'gemini', 'local']).optional().default('auto'),
});

export const RawFindingSchema = z.object({
  id: z.string().min(1).max(80).optional(),
  category: z.enum(FINDING_CATEGORIES),
  title: z.string().min(1).max(160),
  description: z.string().min(1).max(800),
  status: z.enum(FINDING_STATUSES),
  exactQuote: z.string().max(500).nullable().optional(),
  sourceStart: z.number().int().min(0).nullable().optional(),
  sourceEnd: z.number().int().min(0).nullable().optional(),
  rationale: z.string().min(1).max(600),
  priority: z.enum(FINDING_PRIORITIES),
  clarificationQuestion: z.string().max(400).nullable().optional(),
  suggestedOptions: z.array(z.string().min(1).max(120)).max(6).optional().default([]),
  isDeliverable: z.boolean().optional().default(false),
  scopeDisposition: z.enum(SCOPE_DISPOSITIONS).optional().default('in_scope'),
  provenance: z.enum(PROVENANCES).optional().default('original_request'),
  conflictGroup: z.string().max(80).nullable().optional(),
  unverifiedEvidence: z.boolean().optional().default(false),
});

export const VerifiedFindingSchema = RawFindingSchema.extend({
  id: z.string().min(1),
  exactQuote: z.string().nullable(),
  sourceStart: z.number().int().min(0).nullable(),
  sourceEnd: z.number().int().min(0).nullable(),
  clarificationQuestion: z.string().nullable(),
  suggestedOptions: z.array(z.string()),
  isDeliverable: z.boolean(),
  scopeDisposition: z.enum(SCOPE_DISPOSITIONS),
  provenance: z.enum(PROVENANCES),
  clientAnswer: z.string().nullable().optional(),
  questionStatus: z.enum(['open', 'undecided', 'resolved']).optional(),
  isCompleted: z.boolean().optional(),
  conflictGroup: z.string().nullable().optional(),
  unverifiedEvidence: z.boolean().optional(),
});

export const AiRawResponseSchema = z.object({
  projectTitle: z.string().min(1).max(140).optional(),
  summary: z.string().min(1).max(500).optional(),
  findings: z.array(RawFindingSchema).min(1).max(60),
});

export const GEMINI_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    projectTitle: {
      type: 'string',
      description: 'Short factual title derived strictly from the client request.',
    },
    summary: {
      type: 'string',
      description: 'One or two concise sentences summarizing only confirmed facts and noting key gaps.',
    },
    findings: {
      type: 'array',
      description: 'Atomic requirements, ambiguities, exclusions, conflicts, and missing decisions.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          category: { type: 'string', enum: FINDING_CATEGORIES },
          title: { type: 'string' },
          description: { type: 'string' },
          status: { type: 'string', enum: FINDING_STATUSES },
          exactQuote: {
            type: 'string',
            nullable: true,
            description: 'Verbatim substring copied exactly from the client request. MUST be null when status is Missing.',
          },
          rationale: {
            type: 'string',
            description: 'Short factual reason explaining why this item is Confirmed, Unclear, or Missing.',
          },
          priority: { type: 'string', enum: FINDING_PRIORITIES },
          clarificationQuestion: {
            type: 'string',
            nullable: true,
            description: 'Client-friendly question for Unclear or Missing items. Null for unambiguously Confirmed items.',
          },
          suggestedOptions: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional concise choices for client clarification (never treat as confirmed).',
          },
          isDeliverable: {
            type: 'boolean',
            description: 'True ONLY if status is Confirmed, scopeDisposition is in_scope, and it is a concrete deliverable.',
          },
          scopeDisposition: { type: 'string', enum: SCOPE_DISPOSITIONS },
          conflictGroup: {
            type: 'string',
            nullable: true,
            description: 'Optional shared identifier if two findings contradict each other.',
          },
        },
        required: [
          'category',
          'title',
          'description',
          'status',
          'exactQuote',
          'rationale',
          'priority',
          'clarificationQuestion',
          'suggestedOptions',
          'isDeliverable',
          'scopeDisposition',
        ],
      },
    },
  },
  required: ['projectTitle', 'summary', 'findings'],
};
