// Comparative records linking Tangut vocabulary with Tibetan loanword/calque originals,
// Sanskrit Buddhist loans and dhāraṇī transmissions, and Qing-era (1748–1750) Xīfān Yìyǔ
// (川番譯語) vocabularies in Tibetan script with romanization.
import DATA from '../data/tangut-comparisons.json' with { type: 'json' }
import { foldLatin, foldScript, isTibetanScript } from './tibetan.js'

/** @typedef {'tibetan' | 'sanskrit' | 'jiarong' | 'baima' | 'lyuzu' | 'duoxu'} ComparisonGroupId */
/** @typedef {{ id: string, author: string, year: number | null, title: string, where: string, url: string }} ComparisonSource */
/** @typedef {{
 *   id: string,
 *   group: ComparisonGroupId,
 *   headZh: string,
 *   glossEn: string,
 *   category: string,
 *   tibetan?: string,
 *   wylie?: string,
 *   sanskrit?: string,
 *   iast?: string,
 *   hanGloss?: string,
 *   recon?: string,
 *   tangut?: string,
 *   gong?: string,
 *   route?: string,
 *   source: string,
 *   locator: string,
 *   note: string,
 * }} ComparisonEntry */

export const COMPARISON_GROUPS = /** @type {const} */ ([
  { id: 'tibetan' },
  { id: 'sanskrit' },
  { id: 'jiarong' },
  { id: 'baima' },
  { id: 'lyuzu' },
  { id: 'duoxu' },
])

/** @type {ComparisonSource[]} */
export const COMPARISON_SOURCES = DATA.sources
/** @type {ComparisonEntry[]} */
export const COMPARISON_ENTRIES = /** @type {ComparisonEntry[]} */ (DATA.entries)

/** @type {Map<string, ComparisonSource>} */
const sourceMap = new Map(COMPARISON_SOURCES.map(source => [source.id, source]))
/** @param {string} id */
export const comparisonSource = id => sourceMap.get(id)

/** @type {Map<string, ComparisonEntry[]>} */
const byChar = new Map()
for (const entry of COMPARISON_ENTRIES) {
  if (!entry.tangut) continue
  for (const char of new Set([...entry.tangut])) {
    const list = byChar.get(char)
    if (list) list.push(entry)
    else byChar.set(char, [entry])
  }
}

/** Comparative entries that feature this Tangut character. @param {string} char */
export const comparisonsForChar = char => byChar.get(char) ?? []

/** Fold Latin/IAST text by stripping diacritics and punctuation for forgiving search. @param {string} text */
const foldAscii = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['`’\-.\s]+/g, '')

/**
 * Filter comparative records by group (`'all'` or a specific group id) and free-text query
 * across Tangut, Chinese headwords/glosses, English, Tibetan script, Wylie, Devanagari, IAST,
 * and Gong Hwang-cherng readings.
 * @param {ComparisonEntry[]} entries
 * @param {'all' | ComparisonGroupId} group
 * @param {string} query
 * @returns {ComparisonEntry[]}
 */
export function filterComparisons(entries, group, query) {
  const scoped = group === 'all' ? entries : entries.filter(entry => entry.group === group)
  const raw = query.trim()
  if (!raw) return scoped
  const qLower = raw.toLowerCase()
  const qAscii = foldAscii(raw)
  const qLatin = foldLatin(raw)
  const qTib = isTibetanScript(raw) ? foldScript(raw) : ''
  return scoped.filter(entry => {
    if (qTib && entry.tibetan && foldScript(entry.tibetan).includes(qTib)) return true
    if (entry.tangut?.includes(raw)) return true
    if (entry.headZh.toLowerCase().includes(qLower)) return true
    if (entry.glossEn.toLowerCase().includes(qLower)) return true
    if (entry.category.toLowerCase().includes(qLower)) return true
    if (entry.hanGloss?.toLowerCase().includes(qLower)) return true
    if (entry.sanskrit?.includes(raw)) return true
    if (entry.note.toLowerCase().includes(qLower)) return true
    if (entry.locator.toLowerCase().includes(qLower)) return true
    if (qLatin && entry.wylie && foldLatin(entry.wylie).includes(qLatin)) return true
    if (qAscii) {
      if (entry.wylie && foldAscii(entry.wylie).includes(qAscii)) return true
      if (entry.iast && foldAscii(entry.iast).includes(qAscii)) return true
      if (entry.gong && foldAscii(entry.gong).includes(qAscii)) return true
      if (entry.recon && foldAscii(entry.recon).includes(qAscii)) return true
    }
    return false
  })
}
