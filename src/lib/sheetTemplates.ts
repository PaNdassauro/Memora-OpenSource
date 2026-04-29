import { t } from '@/lib/i18n'

// Field types supported by the template system
export const FIELD_TYPES = ['text', 'textarea', 'date', 'instagram', 'vendor-list'] as const
export type FieldType = (typeof FIELD_TYPES)[number]

export interface TemplateField {
  key: string
  label: string
  type: FieldType
  placeholder?: string
}

export interface TemplateSection {
  title: string
  fields: TemplateField[]
}

export interface TemplateDefinition {
  id: string
  name: string
  sections: TemplateSection[]
}

/** Default wedding sections used to seed the initial "Casamento" template */
export function getWeddingSeedSections(): TemplateSection[] {
  return [
    {
      title: t.technicalSheet.event,
      fields: [
        { key: 'event_date', label: t.technicalSheet.eventDate, type: 'text', placeholder: '07/02/2025' },
        { key: 'producer_name', label: t.technicalSheet.producer, type: 'text' },
        { key: 'venue', label: t.technicalSheet.venue, type: 'text' },
      ],
    },
    {
      title: t.technicalSheet.couple,
      fields: [
        { key: 'bride_name', label: t.technicalSheet.brideName, type: 'text' },
        { key: 'bride_instagram', label: `${t.technicalSheet.instagram} (${t.technicalSheet.brideName})`, type: 'instagram' },
        { key: 'groom_name', label: t.technicalSheet.groomName, type: 'text' },
        { key: 'groom_instagram', label: `${t.technicalSheet.instagram} (${t.technicalSheet.groomName})`, type: 'instagram' },
      ],
    },
    {
      title: t.technicalSheet.team,
      fields: [
        { key: 'coordinators', label: t.technicalSheet.coordinators, type: 'text' },
        { key: 'schedule', label: t.technicalSheet.schedule, type: 'textarea', placeholder: '05/02 - Jantar de boas-vindas | 06/02 - Passeio de barco | 07/02 - Casamento' },
        { key: 'photographer_name', label: t.technicalSheet.photographer, type: 'text' },
        { key: 'photographer_instagram', label: `${t.technicalSheet.instagram} (${t.technicalSheet.photographer})`, type: 'instagram' },
        { key: 'videographer_name', label: t.technicalSheet.videographer, type: 'text' },
        { key: 'videographer_instagram', label: `${t.technicalSheet.instagram} (${t.technicalSheet.videographer})`, type: 'instagram' },
      ],
    },
    {
      title: t.technicalSheet.vendors,
      fields: [
        { key: 'vendors', label: t.technicalSheet.vendors, type: 'vendor-list' },
      ],
    },
    {
      title: t.technicalSheet.observations,
      fields: [
        { key: 'notes', label: t.technicalSheet.observations, type: 'textarea' },
      ],
    },
  ]
}

/** Wedding template field keys that map to fixed DB columns (for legacy migration) */
export const WEDDING_FIELD_KEYS = [
  'event_date', 'producer_name', 'venue',
  'bride_name', 'bride_instagram', 'groom_name', 'groom_instagram',
  'coordinators', 'schedule',
  'photographer_name', 'photographer_instagram',
  'videographer_name', 'videographer_instagram',
  'notes',
] as const

/** Generate a stable key from a label (used when creating new fields) */
export function generateFieldKey(label: string): string {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    || `field_${Date.now()}`
}
