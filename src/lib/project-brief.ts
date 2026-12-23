import { z } from 'zod'

export const projectTypes = [
  'websites',
  'web-apps',
  'mobile-apps',
  'ecommerce',
  'ui-ux',
  'maintenance',
] as const

export const scopeModules = [
  'landing',
  'contentPages',
  'dashboard',
  'catalogue',
  'bookingFlow',
  'contentManagement',
  'userAccounts',
  'reports',
] as const

export const projectFeatures = [
  'accounts',
  'adminPanel',
  'payments',
  'bookings',
  'multiLanguage',
  'notifications',
  'analytics',
  'apiIntegrations',
  'search',
  'contentManagement',
] as const

export const frontendStacks = ['', 'React', 'Next.js', 'Vue'] as const
export const backendStacks = ['', 'Node.js', 'Laravel'] as const
export const databaseStacks = ['', 'Supabase', 'Firebase', 'PostgreSQL'] as const
export const mobileStacks = ['', 'Flutter', 'React Native'] as const

const scopeSchema = z.object({
  pages: z.array(z.enum(scopeModules)).max(12),
  features: z.array(z.enum(projectFeatures)).max(12),
  expectedUsers: z.enum(['small', 'medium', 'large', 'unknown']),
  projectStage: z.enum(['new', 'existing']),
})

const technologySchema = z.object({
  mode: z.enum(['recommend', 'specified']),
  frontend: z.enum(frontendStacks),
  backend: z.enum(backendStacks),
  database: z.enum(databaseStacks),
  mobile: z.enum(mobileStacks),
})

const timelineSchema = z.object({
  targetDate: z.string().max(10),
  flexibility: z.enum(['flexible', 'fixed']),
  deliveryPlan: z.enum(['mvp', 'full']),
})

const budgetRanges = ['unspecified', 'small', 'medium', 'large'] as const
const previewIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const previewIdSchema = z
  .string()
  .trim()
  .max(36)
  .refine((value) => value === '' || previewIdPattern.test(value))

const detailsSchema = z.object({
  projectName: z.string().trim().min(2).max(120),
  businessType: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(5000),
  references: z.string().max(1800),
  preferredContactTime: z.enum(['anytime', 'morning', 'afternoon', 'evening']),
  budget: z.enum(budgetRanges).default('unspecified'),
  previewId: previewIdSchema.default(''),
})

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().max(254).refine(
    (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  ),
  whatsapp: z.string().trim().max(40),
  telegram: z.string().trim().max(40),
})

export const projectBriefSchema = z.object({
  service: z.union([z.literal(''), z.enum(projectTypes)]),
  scope: scopeSchema,
  tech_choice: technologySchema,
  timeline: timelineSchema,
  details: detailsSchema,
  contact: contactSchema,
  consultation: z.boolean().default(false),
}).superRefine((brief, context) => {
  if (!brief.service) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['service'],
      message: 'A project type is required.',
    })
  }

  if (brief.scope.pages.length + brief.scope.features.length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['scope'],
      message: 'Choose at least one module or feature.',
    })
  }

  if (
    brief.tech_choice.mode === 'specified' &&
    (!brief.tech_choice.frontend ||
      !brief.tech_choice.backend ||
      !brief.tech_choice.database ||
      (brief.service === 'mobile-apps' && !brief.tech_choice.mobile))
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['tech_choice'],
      message: 'Complete the technology choices or request a recommendation.',
    })
  }

  if (brief.timeline.flexibility === 'fixed') {
    const date = new Date(`${brief.timeline.targetDate}T00:00:00.000Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(brief.timeline.targetDate) ||
      Number.isNaN(date.valueOf()) ||
      date.toISOString().slice(0, 10) !== brief.timeline.targetDate
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['timeline'],
        message: 'A valid target date is required for a fixed timeline.',
      })
    }
  }

  const references = brief.details.references
    .split(/\r?\n/)
    .map((reference) => reference.trim())
    .filter(Boolean)

  if (references.length > 5 || references.some((reference) => {
    try {
      const url = new URL(reference)
      return url.protocol !== 'https:' && url.protocol !== 'http:'
    } catch {
      return true
    }
  })) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['details'],
      message: 'Use up to five valid web links.',
    })
  }

  if (!brief.contact.email && !brief.contact.whatsapp && !brief.contact.telegram) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['contact'],
      message: 'At least one contact method is required.',
    })
  }
})

export const projectBriefDraftSchema = z.object({
  service: z.union([z.literal(''), z.enum(projectTypes)]).optional(),
  scope: scopeSchema.partial().optional(),
  tech_choice: technologySchema.partial().optional(),
  timeline: timelineSchema.partial().optional(),
  details: detailsSchema.partial().optional(),
  contact: contactSchema.partial().optional(),
  consultation: z.boolean().optional(),
})

export type ProjectBriefValues = z.infer<typeof projectBriefSchema>

export const emptyProjectBrief: ProjectBriefValues = {
  service: '',
  scope: {
    pages: [],
    features: [],
    expectedUsers: 'unknown',
    projectStage: 'new',
  },
  tech_choice: {
    mode: 'recommend',
    frontend: '',
    backend: '',
    database: '',
    mobile: '',
  },
  timeline: {
    targetDate: '',
    flexibility: 'flexible',
    deliveryPlan: 'mvp',
  },
  details: {
    projectName: '',
    businessType: '',
    description: '',
    references: '',
    preferredContactTime: 'anytime',
    budget: 'unspecified',
    previewId: '',
  },
  contact: {
    name: '',
    email: '',
    whatsapp: '',
    telegram: '',
  },
  consultation: false,
}
