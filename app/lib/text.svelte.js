// The text being written: one per browser, kept in local storage. Every finder inserts into it at
// the caret, so a character can be found by any method and land in the same place.
import { hex, ix, isTangut } from './db.svelte.js'

const KEY = 'tangut-input:text'

export const text = $state({
  value: (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || '',
  /** The caret, remembered while focus is elsewhere. */
  start: -1,
  end: -1,
})

/** The text a sample replaced, kept so the reader can return to it. */
export const sampleHistory = $state({ backup: /** @type {string | null} */ (null) })

/** Every field that holds this text: the writing strip and the transcribe box. @type {Set<HTMLTextAreaElement>} */
const fields = new Set()
/** The field an insertion follows: the focused one, else the last one attached. @type {HTMLTextAreaElement | null} */
let last = null

/** A field for this text registers itself so insertions follow its caret. @param {HTMLTextAreaElement} element */
export function attach(element) {
  fields.add(element)
  last = element
}

/** @param {HTMLTextAreaElement} element */
export function detach(element) {
  fields.delete(element)
  if (last === element) last = null
}

/** @returns {HTMLTextAreaElement | null} */
function field() {
  const focused = /** @type {HTMLElement | null} */ (document.activeElement)
  return focused instanceof HTMLTextAreaElement && fields.has(focused) ? focused : last
}

function save() {
  try { localStorage.setItem(KEY, text.value) } catch { /* storage may be full or blocked */ }
}

/** @param {string} value */
export function setText(value) {
  text.value = value
  save()
}

/** Load a sample passage, remembering the text it replaces. @param {string} value */
export function loadSample(value) {
  if (value === text.value) return
  if (sampleHistory.backup === null) sampleHistory.backup = text.value
  setText(value)
}

/** Put back the text a sample replaced. */
export function restoreSample() {
  if (sampleHistory.backup === null) return
  setText(sampleHistory.backup)
  sampleHistory.backup = null
}

/** Remember the caret of the writing field. */
export function remember() {
  const element = field()
  if (!element) return
  text.start = element.selectionStart
  text.end = element.selectionEnd
}

/** Snap an offset off the middle of a UTF-16 surrogate pair.
 * @param {string} value @param {number} index @param {-1 | 1} step */
function snapOffset(value, index, step) {
  if (index <= 0 || index >= value.length) return index
  const before = value.charCodeAt(index - 1)
  const after = value.charCodeAt(index)
  return before >= 0xD800 && before <= 0xDBFF && after >= 0xDC00 && after <= 0xDFFF ? index + step : index
}

/** Clamp the remembered caret or selection to valid code-point boundaries. */
function bounds() {
  const value = text.value
  const length = value.length
  const rawStart = text.start < 0 || text.start > length ? length : text.start
  const rawEnd = text.end < 0 || text.end > length ? length : Math.max(rawStart, text.end)
  if (rawEnd > rawStart) return [snapOffset(value, rawStart, -1), snapOffset(value, rawEnd, 1)]
  const at = snapOffset(value, rawStart, 1)
  return [at, at]
}

/** Insert at the caret (the end, when the caret was never placed). @param {string} chars */
export function insert(chars) {
  const [start, end] = bounds()
  text.value = text.value.slice(0, start) + chars + text.value.slice(end)
  text.start = text.end = start + chars.length
  save()
  const element = field()
  if (element) {
    const at = text.start
    queueMicrotask(() => element.setSelectionRange(at, at))
  }
}

/** Delete the character before the caret, as Backspace in an empty code box does. */
export function backspace() {
  const [start, end] = bounds()
  // A selection is what goes, and nothing before it.
  if (end > start) {
    text.value = text.value.slice(0, start) + text.value.slice(end)
    text.start = text.end = start
    save()
    return
  }
  const chars = [...text.value.slice(0, start)]
  if (!chars.length) return
  const removed = chars.pop() ?? ''
  text.value = text.value.slice(0, start - removed.length) + text.value.slice(start)
  text.start = text.end = start - removed.length
  save()
}

/** The text as code points. @param {string} value */
export const asCodePoints = value => [...value].filter(isTangut).map(char => `U+${hex(char)}`).join(' ')

/** The text as Cangjie codes, a character without a code shown as its code point. @param {string} value */
export const asCodes = value => [...value].filter(isTangut).map(char => ix.codes.get(char)?.at(-1) ?? `U+${hex(char)}`).join(' ')
