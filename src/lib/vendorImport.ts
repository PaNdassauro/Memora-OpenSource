import { z } from 'zod'
import type { Vendor } from '@/types/database.types'

const vendorBulkInputSchema = z.object({
  text: z.string().max(10000),
})

const lineSeparatorRegex = new RegExp('\\s*(?:-|:|\\u2013|\\u2014)\\s*')
const instagramHandleRegex = /@([a-zA-Z0-9._]+)/g

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function extractInstagram(raw: string): { instagram: string; cleaned: string } {
  const matches = [...raw.matchAll(instagramHandleRegex)]
  if (matches.length === 0) {
    return { instagram: '', cleaned: normalizeWhitespace(raw) }
  }

  const last = matches[matches.length - 1]
  const handle = last[1] ?? ''
  const cleaned = normalizeWhitespace(raw.replace(instagramHandleRegex, ' '))
  return { instagram: handle ? `@${handle}` : '', cleaned }
}

export interface ParsedVendorResult {
  vendors: Vendor[]
  skippedLines: number
}

export function parseVendorsFromText(input: unknown): ParsedVendorResult {
  const parsedInput = vendorBulkInputSchema.safeParse(input)
  if (!parsedInput.success) {
    return { vendors: [], skippedLines: 0 }
  }

  const lines = parsedInput.data.text
    .replace(/\s+\|\s+/g, '\n')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const vendors: Vendor[] = []
  let skippedLines = 0

  for (const line of lines) {
    const parts = line.split(lineSeparatorRegex).map(normalizeWhitespace).filter(Boolean)

    let category = ''
    let rest = line
    if (parts.length >= 2) {
      category = parts[0]
      rest = parts.slice(1).join(' ')
    }

    const { instagram, cleaned } = extractInstagram(rest)
    const name = cleaned || (instagram ? instagram : '')

    if (!name) {
      skippedLines++
      continue
    }

    vendors.push({
      category,
      name,
      instagram,
    })
  }

  return { vendors, skippedLines }
}
