import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import {
  COMPARISON_GROUPS,
  COMPARISON_SOURCES,
  COMPARISON_ENTRIES,
  comparisonSource,
  comparisonsForChar,
  filterComparisons,
} from '../app/lib/comparisons.js'
import en from '../messages/en.json' with { type: 'json' }
import ja from '../messages/ja.json' with { type: 'json' }
import ko from '../messages/ko.json' with { type: 'json' }
import zhHans from '../messages/zh-Hans.json' with { type: 'json' }
import zhHant from '../messages/zh-Hant.json' with { type: 'json' }

const entriesData = JSON.parse(gunzipSync(readFileSync('app/data/tangut-entries.json.gz')).toString('utf8'))
const validTangut = new Set(entriesData.rows.map(row => row[0]))

test('every comparison group has entries and every entry has a valid source', () => {
  const ids = new Set()
  for (const g of COMPARISON_GROUPS) {
    expect(COMPARISON_ENTRIES.some(e => e.group === g.id), g.id).toBe(true)
  }
  for (const entry of COMPARISON_ENTRIES) {
    expect(ids.has(entry.id), entry.id).toBe(false)
    ids.add(entry.id)
    expect(comparisonSource(entry.source), entry.id).toBeDefined()
    expect(entry.locator.length, entry.id).toBeGreaterThan(0)
  }
  for (const source of COMPARISON_SOURCES) {
    expect(source.url, source.id).toStartWith('https://')
  }
})

test('every Tibetan entry carries both Tibetan script and Wylie romanization, and Sanskrit carries both Devanagari and IAST', () => {
  for (const entry of COMPARISON_ENTRIES) {
    if (entry.tibetan) expect(entry.wylie?.trim().length, entry.id).toBeGreaterThan(0)
    if (entry.wylie) expect(entry.tibetan?.trim().length, entry.id).toBeGreaterThan(0)
    if (entry.sanskrit) expect(entry.iast?.trim().length, entry.id).toBeGreaterThan(0)
    if (entry.iast) expect(entry.sanskrit?.trim().length, entry.id).toBeGreaterThan(0)
    if (entry.group !== 'sanskrit') {
      expect(entry.tibetan?.trim().length, entry.id).toBeGreaterThan(0)
      expect(entry.wylie?.trim().length, entry.id).toBeGreaterThan(0)
    }
  }
})

test('every Tangut character referenced in comparisons exists in tangut-entries.json.gz', () => {
  for (const entry of COMPARISON_ENTRIES) {
    if (!entry.tangut) continue
    for (const ch of [...entry.tangut]) {
      expect(validTangut.has(ch), `${entry.id}: ${ch}`).toBe(true)
    }
  }
})

test('comparisonsForChar resolves loanwords and cognates by Tangut character', () => {
  expect(comparisonsForChar('𘐀').some(e => e.id === 'tib-bod')).toBe(true)
  expect(comparisonsForChar('𘒶').some(e => e.id === 'skt-buddha')).toBe(true)
  expect(comparisonsForChar('𗙫').some(e => e.id === 'skt-om')).toBe(true)
  expect(comparisonsForChar('𗄓').length).toBeGreaterThanOrEqual(3)
})

test('filterComparisons matches Tibetan script, Wylie, IAST, Chinese gloss, and Tangut', () => {
  expect(filterComparisons(COMPARISON_ENTRIES, 'all', 'བོད').some(e => e.id === 'tib-bod')).toBe(true)
  expect(filterComparisons(COMPARISON_ENTRIES, 'jiarong', "tsu'u ri").some(e => e.id === 'jr-star')).toBe(true)
  expect(filterComparisons(COMPARISON_ENTRIES, 'sanskrit', 'mahakarunika').some(e => e.id === 'skt-mahakarunika')).toBe(true)
  expect(filterComparisons(COMPARISON_ENTRIES, 'lyuzu', '墨等刻').some(e => e.id === 'lz-sky')).toBe(true)
  expect(filterComparisons(COMPARISON_ENTRIES, 'duoxu', 'drmi').some(e => e.id === 'dx-sky')).toBe(true)
  expect(filterComparisons(COMPARISON_ENTRIES, 'baima', 'rtsi').some(e => e.id === 'bm-sedan')).toBe(true)
  expect(filterComparisons(COMPARISON_ENTRIES, 'duoxu', 'rtsag').some(e => e.id === 'dx-bridge')).toBe(true)
})

test('all 5 locale catalogues define every comparison i18n key', () => {
  const keys = [
    'card.comparisons',
    'card.comparisonsAll',
    'gyalrongic.comp.nav',
    'gyalrongic.comp.title',
    'gyalrongic.comp.intro',
    'gyalrongic.comp.filter',
    'gyalrongic.comp.group.all',
    ...COMPARISON_GROUPS.map(g => `gyalrongic.comp.group.${g.id}`),
    ...COMPARISON_GROUPS.map(g => `gyalrongic.comp.short.${g.id}`),
    ...COMPARISON_GROUPS.map(g => `gyalrongic.comp.note.${g.id}`),
    'gyalrongic.comp.searchPlaceholder',
    'gyalrongic.comp.showing',
    'gyalrongic.comp.empty',
    'gyalrongic.comp.col.variety',
    'gyalrongic.comp.col.headword',
    'gyalrongic.comp.col.original',
    'gyalrongic.comp.col.hanGloss',
    'gyalrongic.comp.col.tangut',
    'gyalrongic.comp.col.source',
    'gyalrongic.comp.route.tibetan-loan',
    'gyalrongic.comp.route.areal-loan',
    'gyalrongic.comp.route.tibetan-calque',
    'gyalrongic.comp.route.tibetan-scripture',
    'gyalrongic.comp.route.chinese-mediated',
    'gyalrongic.comp.route.dharani',
  ]
  for (const messages of [en, ja, ko, zhHans, zhHant]) {
    for (const key of keys) expect(messages[key], key).toBeString()
  }
})
