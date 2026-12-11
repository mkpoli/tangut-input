import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { compileModule, parse } from 'svelte/compiler'
import * as svelteClient from 'svelte/internal/client'
import { isImeKey } from '../app/lib/keyboard.js'

function svelteFunction(path, name, sandbox = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  const ast = parse(source, { modern: true })
  const node = ast.instance.content.body.find(item => item.type === 'FunctionDeclaration' && item.id.name === name)
  if (!node) throw new Error(`Function ${name} not found in ${path}`)
  runInNewContext(`${source.slice(node.start, node.end)}\nglobalThis.fn = ${name}`, sandbox)
  return sandbox.fn
}

function keyEvent(key, options = {}) {
  return {
    key,
    isComposing: false,
    keyCode: 0,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true },
    ...options,
  }
}

describe('Backspace with a selection', () => {
  function textFixture(value, start, end) {
    const source = readFileSync(new URL('../app/lib/text.svelte.js', import.meta.url), 'utf8')
    const snapMatch = source.match(/function snapOffset\([\s\S]*?\n\}/)
    const boundsMatch = source.match(/function bounds\(\) \{[\s\S]*?\n\}/)
    const insertMatch = source.match(/export function insert\(chars\) \{[\s\S]*?\n\}/)
    const backspaceMatch = source.match(/export function backspace\(\) \{[\s\S]*?\n\}/)
    expect(snapMatch).not.toBeNull()
    expect(boundsMatch).not.toBeNull()
    expect(insertMatch).not.toBeNull()
    expect(backspaceMatch).not.toBeNull()
    let saves = 0
    const text = { value, start, end }
    const sandbox = { text, save() { saves++ }, field: () => null, queueMicrotask }
    runInNewContext(
      `${snapMatch[0]}\n${boundsMatch[0]}\n${insertMatch[0].replace(/^export /, '')}\n${backspaceMatch[0].replace(/^export /, '')}\nglobalThis.insert = insert\nglobalThis.backspace = backspace`,
      sandbox,
    )
    return { text, insert: sandbox.insert, backspace: sandbox.backspace, saves: () => saves }
  }

  test('deletes only the selected characters and keeps the character before the selection', () => {
    const { text, backspace, saves } = textFixture('\u{17000}\u{17001}\u{17002}', 2, 4)
    backspace()
    expect(text.value).toBe('\u{17000}\u{17002}')
    expect(text.start).toBe(2)
    expect(text.end).toBe(2)
    expect(saves()).toBe(1)
  })

  test('deletes a selection at the start of the text without touching what follows', () => {
    const { text, backspace, saves } = textFixture('\u{17000}\u{17001}', 0, 2)
    backspace()
    expect(text.value).toBe('\u{17001}')
    expect(text.start).toBe(0)
    expect(text.end).toBe(0)
    expect(saves()).toBe(1)
  })

  test('deletes the single surrogate-pair character before a collapsed caret', () => {
    const { text, backspace, saves } = textFixture('\u{17000}\u{17001}\u{17002}', 4, 4)
    backspace()
    expect(text.value).toBe('\u{17000}\u{17002}')
    expect(text.start).toBe(2)
    expect(text.end).toBe(2)
    expect(saves()).toBe(1)
  })

  test('clamps stale out-of-bounds caret and selection offsets after text shrinks', () => {
    const caret = textFixture('\u{17000}', 6, 6)
    caret.backspace()
    expect(caret.text.value).toBe('')
    expect(caret.text.start).toBe(0)
    expect(caret.text.end).toBe(0)
    expect(caret.saves()).toBe(1)

    const selection = textFixture('\u{17000}\u{17001}', 2, 8)
    selection.backspace()
    expect(selection.text.value).toBe('\u{17000}')
    expect(selection.text.start).toBe(2)
    expect(selection.text.end).toBe(2)
    expect(selection.saves()).toBe(1)
  })

  test('snaps stale mid-surrogate offsets to code-point boundaries without leaving lone surrogates', () => {
    const splitSelection = textFixture('\u{17000}', 1, 8)
    splitSelection.backspace()
    expect(splitSelection.text.value).toBe('')
    expect(splitSelection.text.start).toBe(0)
    expect(splitSelection.text.end).toBe(0)
    expect(splitSelection.saves()).toBe(1)

    const splitCaret = textFixture('\u{17000}', 1, 1)
    splitCaret.backspace()
    expect(splitCaret.text.value).toBe('')
    expect(splitCaret.text.start).toBe(0)
    expect(splitCaret.text.end).toBe(0)
    expect(splitCaret.saves()).toBe(1)

    const splitBoth = textFixture('\u{17000}\u{17001}', 1, 3)
    splitBoth.backspace()
    expect(splitBoth.text.value).toBe('')
    expect(splitBoth.text.start).toBe(0)
    expect(splitBoth.text.end).toBe(0)
    expect(splitBoth.saves()).toBe(1)

    const splitInsert = textFixture('\u{17000}', 1, 1)
    splitInsert.insert('\u{17001}')
    expect(splitInsert.text.value).toBe('\u{17000}\u{17001}')
    expect(splitInsert.text.start).toBe(4)
    expect(splitInsert.text.end).toBe(4)
    expect(splitInsert.saves()).toBe(1)
  })

  test('does nothing when the caret is collapsed at the start', () => {
    const { text, backspace, saves } = textFixture('\u{17000}', 0, 0)
    backspace()
    expect(text.value).toBe('\u{17000}')
    expect(saves()).toBe(0)
  })
})

describe('Digits typed in a code box', () => {
  const hits = [{ char: '\u{17000}' }, { char: '\u{17001}' }, { char: '\u{17002}' }]

  test('MiniIme leaves digit keys untouched for code points, four-corner codes, and tones', () => {
    const calls = []
    const keys = svelteFunction('../app/ui/MiniIme.svelte', 'keys', {
      isImeKey,
      hits,
      active: 0,
      id: 'ime',
      tick: () => Promise.resolve(),
      document: { getElementById: () => null },
      put: (...args) => calls.push(args),
      close: () => calls.push('close'),
    })
    for (const digit of '0123456789') {
      const event = keyEvent(digit)
      keys(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(calls).toHaveLength(0)
  })

  test('Sijiao leaves digit keys untouched while candidates are shown', () => {
    const calls = []
    const keys = svelteFunction('../app/pages/Sijiao.svelte', 'keys', {
      isImeKey,
      code: '10',
      shown: hits,
      active: 0,
      page: 0,
      pages: 1,
      PAGE: 9,
      setCode: (...args) => calls.push(['setCode', ...args]),
      commit: (...args) => calls.push(['commit', ...args]),
      turn: (...args) => calls.push(['turn', ...args]),
    })
    for (const digit of '0123456789') {
      const event = keyEvent(digit)
      keys(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(calls).toHaveLength(0)
  })

  test('MiniFinder leaves digit keys untouched while candidates are shown', () => {
    const calls = []
    const searchKey = svelteFunction('../app/ui/MiniFinder.svelte', 'searchKey', {
      isImeKey,
      hits,
      pick: (...args) => calls.push(args),
    })
    for (const digit of '0123456789') {
      const event = keyEvent(digit)
      searchKey(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(calls).toHaveLength(0)
  })

  test('Cangjie ignores digits when empty and picks numbered candidates when a letter code is typed', () => {
    const calls = []
    const sandbox = {
      isImeKey,
      code: '',
      shown: hits,
      active: 0,
      page: 0,
      pages: 1,
      PAGE: 9,
      backspace: () => calls.push(['backspace']),
      setCode: (...args) => calls.push(['setCode', ...args]),
      commit: (...args) => calls.push(['commit', ...args]),
      turn: (...args) => calls.push(['turn', ...args]),
    }
    const keys = svelteFunction('../app/pages/Cangjie.svelte', 'keys', sandbox)

    const emptyEvent = keyEvent('1')
    keys(emptyEvent)
    expect(emptyEvent.defaultPrevented).toBe(false)
    expect(calls).toHaveLength(0)

    sandbox.code = 'msb'
    const pickEvent = keyEvent('2')
    keys(pickEvent)
    expect(pickEvent.defaultPrevented).toBe(true)
    expect(calls).toEqual([['commit', 1]])
  })
})

describe('Copied character link on phones', () => {
  const shouldOpenLinkedCard = svelteFunction('../app/App.svelte', 'shouldOpenLinkedCard')

  test('opens the card sheet on arrival for a bare character link on a phone', () => {
    expect(shouldOpenLinkedCard({ page: '', c: '\u{17000}', q: '' }, { reloaded: false, narrow: true })).toBe(true)
    expect(shouldOpenLinkedCard({ page: '', c: '\u{F023C}', q: '' }, { reloaded: false, narrow: true })).toBe(true)
    expect(shouldOpenLinkedCard({ page: 'variants', c: '\u{17000}', q: '' }, { reloaded: false, narrow: true })).toBe(true)
  })

  test('keeps the sheet closed on desktop, on reload, on finder queries, or without a character', () => {
    expect(shouldOpenLinkedCard({ page: '', c: '\u{17000}', q: '' }, { reloaded: false, narrow: false })).toBe(false)
    expect(shouldOpenLinkedCard({ page: '', c: '\u{17000}', q: '' }, { reloaded: true, narrow: true })).toBe(false)
    expect(shouldOpenLinkedCard({ page: '', c: '\u{17000}', q: 'water' }, { reloaded: false, narrow: true })).toBe(false)
    expect(shouldOpenLinkedCard({ page: 'cangjie', c: '\u{17E39}', q: 'msb' }, { reloaded: false, narrow: true })).toBe(false)
    expect(shouldOpenLinkedCard({ page: '', c: '', q: '' }, { reloaded: false, narrow: true })).toBe(false)
  })

  test('Card builds a bare root link that route.svelte.js decodes for Tangut and PUA code points', () => {
    const card = readFileSync(new URL('../app/ui/Card.svelte', import.meta.url), 'utf8')
    expect(card).toContain("const address = $derived(char ? `${location.origin}${link('', char)}` : '')")

    const routeSource = readFileSync(new URL('../app/lib/route.svelte.js', import.meta.url), 'utf8')
    const readMatch = routeSource.match(/function read\(\) \{[\s\S]*?\n\}/)
    expect(readMatch).not.toBeNull()
    const sandbox = {
      PAGES: [{ path: '' }, { path: 'cangjie' }],
      MORE: [],
      location: { pathname: '/', search: '?c=17000' },
      URLSearchParams,
    }
    runInNewContext(`${readMatch[0]}\nglobalThis.read = read`, sandbox)
    expect(sandbox.read()).toEqual({ page: '', q: '', p: '', c: '\u{17000}' })

    sandbox.location = { pathname: '/', search: '?c=F023C' }
    expect(sandbox.read()).toEqual({ page: '', q: '', p: '', c: '\u{F023C}' })
  })

  test('keeps narrow card sheet breakpoint consistent at fractional widths such as 900.5px', () => {
    const uiSource = readFileSync(new URL('../app/lib/ui.svelte.js', import.meta.url), 'utf8')
    const appSource = readFileSync(new URL('../app/App.svelte', import.meta.url), 'utf8')

    expect(uiSource).toContain("export const WIDE_QUERY = '(min-width: 901px)'")
    expect(uiSource).not.toContain('max-width: 900px')
    expect(appSource).not.toContain('max-width: 900px')
    expect(appSource).not.toContain('max-width:900px')

    // At 900.5px, (min-width: 901px) is false while (max-width: 900px) would also be false.
    const wideMatch = uiSource.match(/export const WIDE_QUERY = [^\n]+/)
    const narrowMatch = uiSource.match(/export const isNarrow = [^\n]+/)
    const chooseMatch = uiSource.match(/export function choose\(char\) \{[\s\S]*?\n\}/)
    expect(wideMatch).not.toBeNull()
    expect(narrowMatch).not.toBeNull()
    expect(chooseMatch).not.toBeNull()

    const ui = { sheet: false }
    const opened = []
    const sandbox = {
      ui,
      open: char => opened.push(char),
      matchMedia: query => ({ matches: query === '(min-width: 901px)' ? false : false }),
      location: { search: '' },
      URLSearchParams,
    }
    runInNewContext(
      `${wideMatch[0].replace(/^export /, '')}\n${narrowMatch[0].replace(/^export /, '')}\n${chooseMatch[0].replace(/^export /, '')}\nglobalThis.isNarrow = isNarrow\nglobalThis.choose = choose`,
      sandbox,
    )
    expect(sandbox.isNarrow()).toBe(true)
    expect(shouldOpenLinkedCard({ page: '', c: '\u{17000}', q: '' }, { reloaded: false, narrow: sandbox.isNarrow() })).toBe(true)
    sandbox.choose('\u{17001}')
    expect(opened).toEqual(['\u{17001}'])
    expect(ui.sheet).toBe(true)
  })
})

describe('Cangjie preview preserves card selections', () => {
  test('preview untracks route.c so choosing a character in the card is not undone by the highlight effect', () => {
    const uiSource = readFileSync(new URL('../app/lib/ui.svelte.js', import.meta.url), 'utf8')
    const previewLine = uiSource.match(/export const preview = [^\n]+/)?.[0]
    expect(previewLine).toBe('export const preview = char => untrack(() => open(char))')

    const cangjie = readFileSync(new URL('../app/pages/Cangjie.svelte', import.meta.url), 'utf8')
    const sijiao = readFileSync(new URL('../app/pages/Sijiao.svelte', import.meta.url), 'utf8')
    expect(cangjie).toContain('if (char) preview(char)')
    expect(sijiao).toContain('if (char) preview(char)')

    // Compile a real Svelte 5 reactive harness using the exact preview expression from ui.svelte.js.
    const harness = `
      const route = $state({ c: '' })
      const shown = $state([{ char: '\\u{17000}' }, { char: '\\u{17002}' }])
      let active = $state(0)
      let runs = 0
      function open(char) {
        if (route.c === char) return
        route.c = char
      }
      ${previewLine.replace(/^export /, '')}
      const stop = $effect.root(() => {
        $effect(() => {
          runs++
          const char = shown[active]?.char
          if (char) preview(char)
        })
      })
      const getRuns = () => runs
      const setActive = index => { active = index }
      export { route, open, stop, getRuns, setActive }
    `
    const compiled = compileModule(harness, { generate: 'client' }).js.code
    const body = compiled
      .replace(/^import \* as \$ from ['"]svelte\/internal\/client['"];?\s*/m, '')
      .replace(/export \{([^}]+)\};?\s*$/m, 'return {$1};')
    const api = new Function('$', 'untrack', body)(svelteClient, svelteClient.untrack)

    try {
      svelteClient.flush()
      expect(api.route.c).toBe('\u{17000}')
      expect(api.getRuns()).toBe(1)

      // Choosing another character in the card updates route.c without re-triggering Cangjie's effect.
      api.open('\u{17001}')
      svelteClient.flush()
      expect(api.route.c).toBe('\u{17001}')
      expect(api.getRuns()).toBe(1)

      // Moving the Cangjie highlight previews the newly highlighted candidate.
      api.setActive(1)
      svelteClient.flush()
      expect(api.route.c).toBe('\u{17002}')
      expect(api.getRuns()).toBe(2)
    } finally {
      api.stop()
    }
  })
})
