// The records every page reads, loaded once and indexed for each way of finding a character.
// The indexes are plain (not reactive) objects; only the load status is state.
import { indexTibetan, foldScript } from './tibetan.js'
import { indexTibetanSeta } from './seta.js'
import { indexTangutPua, indexUnencodedPua, indexEncodedPua, indexEncodedPuaByChar, indexPuaIds, indexPuaByCode } from './pua.js'
import { indexIdentifiers } from './identifiers.js'
import { englishGloss } from './gloss.js'
import { loadCodes, loadEntries, loadStrokes, loadAttestation, loadSamples, loadSijiao, loadRhymes, loadCcamcIndex, loadTibetan, loadTibetanRhymes, loadGongRhymes, loadChineseRhymes, loadTibetanHands, loadDownes, loadLeilin, loadTangutNames, loadPartNames, loadShapeHints, loadFrequency, loadHanzi, loadSupplement, loadNewestIds, loadReadingSources, loadIdentifiers, loadTibetanSeta, loadTangutPua, loadZzz, loadWenhai, loadIdsAliases } from './data.js'
import { indexHanzi } from './hanzi.js'
import { indexWenhai } from './wenhai.js'
import { possiblePairs, variantIndex, variantFamilies, familyIndex, SURROUNDING } from './variants.js'
import { indexReadings, indexHiddenReadings } from './reading.js'
import { OPERATORS, isTangut, buildPartIndex } from './composition.js'
import { indexIdsDescriptions } from './ids-views.js'
import { indexDescriptions } from './description.js'
import { indexShapeSpellings } from './names.js'

/** @typedef {import('./data.js').Entry} Entry */

export { OPERATORS, isTangut }

/** @param {string} char */
export const isComponent = char => /^[\u{18800}-\u{18AFF}\u{18D80}-\u{18DFF}]$/u.test(char)
/** The ranges a bundled face draws: Noto Serif Tangut 2.168 through the old end of each block, and
 *  the Tangut N4694 subset for what it lacks. @type {[number, number][]} */
const GLYPH_RANGES = [[0x17000, 0x187FF], [0x18800, 0x18AFF], [0x18D00, 0x18D20], [0x18D80, 0x18DF2]]
/** Whether the bundled faces draw the character. @param {string} char */
export const hasGlyph = char => {
  const code = char.codePointAt(0) ?? 0
  return GLYPH_RANGES.some(([low, high]) => code >= low && code <= high)
}
/** @param {string} char */
export const hex = char => (char.codePointAt(0) ?? 0).toString(16).toUpperCase()
/** @param {string} char */
export const codePoint = char => `U+${hex(char)}`

export const db = $state({
  /** @type {'loading' | 'ready' | 'failed'} */ status: 'loading',
  /** @type {import('./data.js').Attestation | null} */ attestation: null,
  /** Whether the attestation request failed. */ attestationFailed: false,
  /** @type {import('./data.js').Sample[]} */ samples: [],
})

/** The indexes, filled when the records arrive. */
export const ix = {
  /** @type {Entry[]} */ entries: [],
  /** @type {Map<string, Entry>} */ byChar: new Map(),
  /** Complete recorded descriptions, used to render editorial views. @type {Map<string, Set<string>>} */ idsIndex: new Map(),
  /** The characters recorded under each description. @type {Map<string, string[]>} */ byDescription: new Map(),
  /** Recorded and editorial descriptions, ordered for prefix search. @type {[string, string][]} */ descriptions: [],
  /** Variant forms, stated and possible. @type {Map<string, import('./variants.js').Variants>} */ variants: new Map(),
  /** @type {import('./variants.js').PossiblePair[]} */ variantPairs: [],
  /** @type {import('./variants.js').Family[]} */ variantGroups: [],
  /** The group each character stands in. @type {Map<string, import('./variants.js').Family>} */ familyOf: new Map(),
  /** Cangjie codes by character, shortest first. @type {Map<string, string[]>} */ codes: new Map(),
  /** Every [code, character] pair, ordered by code. @type {[string, string][]} */ codeList: [],
  /** Characters and components with a component code (one beginning `p`), by code. @type {[string, string][]} */ palette: [],
  /** @type {import('./reading.js').Reading[]} */ readings: [],
  /** CCAMC readings Wiktionary does not carry, used by the search and never shown. @type {import('./reading.js').HiddenReading[]} */ hiddenReadings: [],
  /** CCAMC glosses as normalized terms, used by the meaning search and never shown.
   *  @type {{ meanings: Record<string, Record<string, string[]>> }} */ ccamcMeanings: { meanings: {} },
  /** @type {Map<string, number>} */ strokes: new Map(),
  /** Numbers and legacy code points by character. @type {Map<string, import('./identifiers.js').Row[]>} */ identifiers: new Map(),
  /** Every identifier key, to the characters it names. @type {Map<string, string[]>} */ identifierIndex: new Map(),
  /** Where each identifier system comes from. @type {Record<string, { name: string, url: string, note?: string, licence?: string }>} */ identifierSources: {},
  /** The maximum count of each part across possible trees. @type {Map<string, Map<string, number>>} */ partsOf: new Map(),
  /** The characters holding each part at any layer. @type {Map<string, Set<string>>} */ usedBy: new Map(),
  /** The parts each description names directly, character parts included. @type {Map<string, string[]>} */ directPartsOf: new Map(),
  /** Other descriptions of a character, with the source that gives each. @type {Map<string, { ids: string, source: string, detail?: string, lang?: string }[]>} */ idsAliases: new Map(),
  /** Every description of a character with the operator it opens with, the record first.
   * @type {ReturnType<typeof buildPartIndex>['descriptionGroups']} */ descriptionGroups: new Map(),
  /** The outermost operator of each character's editorial description. @type {Map<string, string>} */ layoutOf: new Map(),
  /** The layouts each description answers, ⿰ also for a surrounding ⿺. @type {Map<string, Set<string>>} */ layoutsOf: new Map(),
  /** Every character the site knows, in code point order. @type {string[]} */ all: [],
  /** Four-corner codes by character. @type {Map<string, string>} */ sijiao: new Map(),
  /** [code, character] pairs ordered by code. @type {[string, string][]} */ sijiaoList: [],
  /** The rhyme books' record by character. @type {Map<string, import('./data.js').RhymeChars[string]>} */ rhymes: new Map(),
  /** The 文海 and its fanqie chains, indexed. @type {import('./wenhai.js').WenhaiIndex | null} */ wenhai: null,
  /** Where the rhyme record comes from, for the sources page. @type {import('./data.js').Rhymes['source'] | null} */ rhymeSource: null,
  /** The characters whose spelling is read from this one. @type {Map<string, Set<string>>} */ fanqieUsedBy: new Map(),
  /** The 掌中珠's Chinese transcription of each Tangut character, with the entry it stands in.
   *  @type {Map<string, import('./data.js').ZzzPair[]>} */ zzz: new Map(),
  /** Tibetan phonetic glosses by character: [Wylie, Tibetan script, [[shelfmark, count]…]]. @type {Map<string, [string, string, [string, number][]][]>} */ tibetan: new Map(),
  /** The Tibetan spellings at each crossing: `rhyme·tone`, then initial class. @type {Record<string, Record<string, [string, string][]>>} */ tibetanRhymes: {},
  /** 龔煌城's value for each rhyme. @type {Record<string, string>} */ gongRhymes: {},
  /** The Chinese characters transcribing each rhyme: [character, final?]. @type {Record<string, [string, string?][]>} */ chineseRhymes: {},
  /** Tibetan spellings by hand class and Sanskrit, by character. @type {Record<string, { tibetan?: [string, string, number, string, string, string][], sanskrit?: [string, string, string][] }>} */ tibetanHands: {},
  /** Every Tibetan spelling, keyed for search. @type {import('./tibetan.js').TibetanSpelling[]} */ tibetanIndex: [],
  /** Tibetan Extension-A codes, keyed by the folded Unicode sequence. @type {Map<string, string>} */ seta: new Map(),
  /** Characters whose Tibetan spelling has each Set A code. @type {Map<string, Map<string, string>>} */ setaIndex: new Map(),
  /** Tangut Yinchuan PUA variants by encoded base character. @type {Map<string, [string, string, string[]][]>} */ pua: new Map(),
  /** The base characters each PUA code names. @type {Map<string, string[]>} */ puaIndex: new Map(),
  /** The PUA row for every code with an encoded base. @type {Map<string, { code: string, ids: string, sources: string[], char: string }>} */ puaByCode: new Map(),
  /** The PUA table and its source record. @type {import('./data.js').TangutPua | null} */ puaSource: null,
  /** PUA rows without an encoded base character: [code, IDS, sources][]. @type {[string, string, string[]][]} */ puaUnencoded: [],
  /** The same rows by code. @type {Map<string, { code: string, ids: string, sources: string[] }>} */ puaUnencodedIndex: new Map(),
  /** The same rows by their exact IDS. @type {Map<string, { code: string, ids: string, sources: string[] }>} */ puaIdsIndex: new Map(),
  /** PUA rows that Unicode 18.0 gives a character. @type {[string, string, string[], string][]} */ puaEncoded: [],
  /** The same rows by code. @type {Map<string, { code: string, ids: string, sources: string[], point: string, char: string }>} */ puaEncodedIndex: new Map(),
  /** The same rows by their Unicode 18.0 character. @type {Map<string, { code: string, ids: string, sources: string[], point: string, char: string }[]>} */ puaEncodedByChar: new Map(),
  /** Alan Downes's English gloss by character. @type {Map<string, string>} */ downes: new Map(),
  /** The Chinese words the Tangut 類林 uses for a character. @type {Map<string, [string, number][]>} */ leilin: new Map(),
  /** Literal Hanzi glosses and whole names with their evidence. @type {import('./hanzi.js').HanziIndex} */ hanzi: { glosses: new Map(), phrases: [] },
  /** @type {Record<string, import('./hanzi.js').HanziSource>} */ hanziSources: {},
  /** How often each character occurs in the corpus. @type {Map<string, number>} */ frequency: new Map(),
  /** Japanese shape names for Tangut components. @type {{ name: string, char: string, source: string, detail: string, credit: string }[]} */ names: [],
  /** The shape spelling of each character whose parts all have a shape name. @type {Map<string, string[]>} */ shapeSpellings: new Map(),
  /** The same names compared across languages. @type {{ languages: string[], rows: { char: string, names: Record<string, string[]>, source: string }[] } | null} */ partNames: null,
  /** The components Tangut Components Supplement adds. @type {string[]} */ supplementComponents: [],
  /** Editorial shape hints by component, not names. @type {Map<string, { name: string, char: string, score: number, strokes: number | null, sameStrokes: boolean }[]>} */ shapeHints: new Map(),
  /** Characters one component away, built on the first ask: a reader who means one shape and draws
   *  a neighbour of it needs that neighbour offered. @type {Map<string, string[]>} */ siblings: new Map(),
  /** Whether the sibling index has been built. */ siblingsReady: false,
  /** Where a keyed value stands: char → field → the books and pages it was read from. @type {Record<string, Record<string, { work: string, locator: string, note: string }[]>>} */ citations: {},
}

export async function load() {
  try {
    const [entries, pairs, strokes, identifiers, seta, pua, sijiao, rhymes, hidden, tibetan, tibetanRhymes, gongRhymes, chineseRhymes, zzz, tibetanHands, downes, leilin, names, partNames, shapeHints, frequency, hanzi, supplement, newestIds, cited, wenhai, idsAliases] = await Promise.all([
      loadEntries(), loadCodes(), loadStrokes(), loadIdentifiers().catch(() => null), loadTibetanSeta().catch(() => null), loadTangutPua().catch(() => null), loadSijiao().catch(() => []), loadRhymes().catch(() => null),
      loadCcamcIndex().catch(() => null), loadTibetan().catch(() => null), loadTibetanRhymes().catch(() => null), loadGongRhymes().catch(() => null), loadChineseRhymes().catch(() => null), loadZzz().catch(() => null), loadTibetanHands().catch(() => null), loadDownes().catch(() => null), loadLeilin().catch(() => null), loadTangutNames().catch(() => []),
      loadPartNames().catch(() => null), loadShapeHints().catch(() => null), loadFrequency().catch(() => null), loadHanzi(), loadSupplement().catch(() => null), loadNewestIds().catch(() => null), loadReadingSources().catch(() => null),
      loadWenhai().catch(() => null),
      loadIdsAliases().catch(() => []),
    ])
    ix.citations = cited?.citations ?? {}
    ix.identifiers = new Map(Object.entries(identifiers?.chars ?? {}))
    ix.identifierSources = identifiers?.sources ?? {}
    ix.identifierIndex = indexIdentifiers(identifiers?.chars ?? {})
    ix.tibetan = new Map(Object.entries(tibetan?.glosses ?? {}))
    ix.zzz = new Map(Object.entries(zzz?.pairs ?? {}))
    ix.tibetanRhymes = tibetanRhymes?.cells ?? {}
    ix.gongRhymes = gongRhymes?.values ?? {}
    ix.chineseRhymes = chineseRhymes?.rhymes ?? {}
    ix.tibetanHands = tibetanHands?.chars ?? {}
    ix.downes = new Map(Object.entries(downes?.glosses ?? {}))
    ix.leilin = new Map(Object.entries(leilin?.glosses ?? {}))
    ix.hanzi = indexHanzi(hanzi)
    ix.hanziSources = hanzi.sources
    ix.tibetanIndex = indexTibetan(ix.tibetan, ix.tibetanHands)
    ix.seta = new Map((seta?.map ?? []).map(([code, script]) => [foldScript(script), code]))
    ix.setaIndex = indexTibetanSeta(ix.seta, ix.tibetan, ix.tibetanHands)
    ix.pua = new Map(Object.entries(pua?.chars ?? {}))
    ix.puaIndex = indexTangutPua(pua?.chars ?? {})
    ix.puaByCode = indexPuaByCode(pua?.chars ?? {})
    ix.puaSource = pua
    ix.puaUnencoded = pua?.unencoded ?? []
    ix.puaUnencodedIndex = indexUnencodedPua(ix.puaUnencoded)
    ix.puaIdsIndex = indexPuaIds(ix.puaUnencoded)
    ix.puaEncoded = pua?.encodedInUnicode18 ?? []
    ix.puaEncodedIndex = indexEncodedPua(ix.puaEncoded)
    ix.puaEncodedByChar = indexEncodedPuaByChar(ix.puaEncoded)
    const recorded = supplement?.characters ?? []
    ix.supplementComponents = recorded.filter(record => record.block === 'components').map(record => record.char)
    const known = new Set(entries.map(entry => entry.char))
    for (const record of recorded) {
      if (record.block === 'components' || known.has(record.char)) continue
      entries.push({
        char: record.char,
        composition: record.ids,
        total_strokes: record.strokes,
        radical: record.radical,
        definitions: {},
        pronunciations: {},
      })
    }
    ix.entries = entries
    ix.byChar = new Map(entries.map(entry => [entry.char, entry]))
    for (const [char, description] of Object.entries(newestIds?.characters ?? {})) {
      const entry = ix.byChar.get(char)
      if (entry && !entry.composition) entry.composition = description
    }
    ix.idsIndex = indexIdsDescriptions(entries)
    ix.descriptions = indexDescriptions(entries, ix.idsIndex)
    for (const entry of entries) {
      if (!entry.composition) continue
      const chars = ix.byDescription.get(entry.composition)
      if (chars) chars.push(entry.char)
      else ix.byDescription.set(entry.composition, [entry.char])
    }
    ix.variantPairs = possiblePairs(entries)
    ix.variants = variantIndex(ix.variantPairs)
    ix.variantGroups = variantFamilies(ix.variantPairs)
    ix.familyOf = familyIndex(ix.variantGroups)
    ix.names = names
    ix.shapeSpellings = indexShapeSpellings(entries, names)
    ix.partNames = partNames
    ix.shapeHints = new Map((shapeHints?.components ?? []).map(row => [row.char, row.candidates]))
    for (const [char, code] of pairs) {
      const list = ix.codes.get(char)
      if (list) list.push(code)
      else ix.codes.set(char, [code])
    }
    for (const list of ix.codes.values()) list.sort((a, b) => a.length - b.length || a.localeCompare(b))
    ix.codeList = pairs.map(([char, code]) => /** @type {[string, string]} */ ([code, char])).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)
    ix.palette = ix.codeList.filter(([code]) => code.startsWith('p'))
    ix.readings = indexReadings(entries)
    ix.hiddenReadings = indexHiddenReadings(hidden)
    if (hidden) ix.ccamcMeanings = { meanings: hidden.meanings ?? {} }
    ix.strokes = new Map(Object.entries(strokes))
    for (const record of recorded) if (record.strokes) ix.strokes.set(record.char, record.strokes)
    for (const alias of idsAliases) {
      const list = ix.idsAliases.get(alias.char)
      if (list) list.push(alias)
      else ix.idsAliases.set(alias.char, [alias])
    }
    const index = buildPartIndex(entries, idsAliases, SURROUNDING)
    ix.partsOf = index.partsOf
    ix.usedBy = index.usedBy
    ix.directPartsOf = index.directPartsOf
    ix.descriptionGroups = index.descriptionGroups
    ix.layoutOf = index.layoutOf
    ix.layoutsOf = index.layoutsOf
    if (frequency) ix.frequency = new Map(Object.entries(frequency.counts))
    if (wenhai) ix.wenhai = indexWenhai(wenhai)
    if (rhymes) {
      ix.rhymes = new Map(Object.entries(rhymes.chars))
      ix.rhymeSource = rhymes.source
      // The two characters a spelling is read from, turned round: who is spelt with this one.
      for (const [spelt, value] of ix.rhymes) {
        for (const cell of [value[3], value[4], value[5], value[6]]) {
          if (!cell || cell === '?' || cell === spelt) continue
          const users = ix.fanqieUsedBy.get(cell)
          if (users) users.add(spelt)
          else ix.fanqieUsedBy.set(cell, new Set([spelt]))
        }
      }
    }
    for (const [char, code] of sijiao) ix.sijiao.set(char, code)
    ix.sijiaoList = [...ix.sijiao].map(([char, code]) => /** @type {[string, string]} */ ([code, char])).sort((a, b) => a[0].localeCompare(b[0]) || (a[1].codePointAt(0) ?? 0) - (b[1].codePointAt(0) ?? 0))
    ix.all = [...new Set([...ix.byChar.keys(), ...ix.codes.keys(), ...recorded.map(record => record.char)])].sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))
    db.status = 'ready'
  } catch (error) {
    console.error(error)
    db.status = 'failed'
  }
  loadAttestation().then(found => { db.attestation = found; db.attestationFailed = false },
    error => { console.error(error); db.attestationFailed = true })
  loadSamples().then(found => { db.samples = found.samples }, error => console.error(error))
}

/** The first English sense, shortened for a tile or a list row. @param {string} char */
export function gloss(char) {
  const entry = ix.byChar.get(char)
  return englishGloss(entry?.definitions, ix.downes.get(char), entry?.wiktionary_zh)
}

/**
 * A character's reconstruction in one of the eight systems, when the records give one. The caller
 * passes the system the reader chose, or the one a reading search matched.
 * @param {string} char
 * @param {string} system
 */
export function readingOf(char, system) {
  return ix.byChar.get(char)?.pronunciations?.[system]?.trim() ?? ''
}

/** The places in the recorded corpus that attest a character. @param {string} char */
export function attested(char) {
  const found = db.attestation
  if (!found) return []
  const rows = found.rows[char] ?? {}
  return found.sources.flatMap(source => (rows[source.id] ?? []).map(([line, position]) => ({ source, line, position, text: found.lines[line] })))
}
