<script>
  // The frame: the bar with the finders, the text being written, the finder of the page, and the
  // card of the open character beside it (a sheet over it on a phone).
  import { tick, untrack } from 'svelte'
  import { isImeKey } from './lib/keyboard.js'
  import { db, load } from './lib/db.svelte.js'
  import { route, go, PAGES, GROUPS, MORE, PRIMARY } from './lib/route.svelte.js'
  import { ui, WIDE_QUERY, applyTangut, applyTheme, setReading } from './lib/ui.svelte.js'
  import { SYSTEMS, systemBaseName, systemTitle } from './lib/reading.js'
  import { toast } from './lib/clip.svelte.js'
  import { i18n, t } from './lib/i18n.svelte.js'
  const ATLAS_LOCALES = new Set(['en', 'ja', 'zh-Hans', 'zh-Hant', 'ko', 'vi'])
  const communityUrl = $derived(`https://glyphatlas.org/${ATLAS_LOCALES.has(i18n.locale) ? i18n.locale : 'en'}/contact`)
  import { applySeo } from './lib/seo.js'
  import Writing from './ui/Writing.svelte'
  import SettingsRows from './ui/SettingsRows.svelte'
  import Card from './ui/Card.svelte'
  import SponsorDialog from './ui/SponsorDialog.svelte'
  import Icon from './ui/Icon.svelte'
  import SiteSelect from './ui/SiteSelect.svelte'
  import Find from './pages/Find.svelte'
  import Cangjie from './pages/Cangjie.svelte'
  import Sijiao from './pages/Sijiao.svelte'
  import Reading from './pages/Reading.svelte'
  import Dataset from './pages/Dataset.svelte'
  import Draw from './pages/Draw.svelte'
  import Fanqie from './pages/Fanqie.svelte'
  import Chains from './pages/Chains.svelte'
  import Chart from './pages/Chart.svelte'
  import Eras from './pages/Eras.svelte'
  import Variants from './pages/Variants.svelte'
  import Texts from './pages/Texts.svelte'
  import Transcribe from './pages/Transcribe.svelte'
  import Convert from './pages/Convert.svelte'
  import Meaning from './pages/Meaning.svelte'
  import Parts from './pages/Parts.svelte'
  import Codes from './pages/Codes.svelte'
  import About from './pages/About.svelte'
  import Intro from './pages/Intro.svelte'
  import Gyalrongic from './pages/Gyalrongic.svelte'
  import Ocr from './pages/Ocr.svelte'

  /** Whether a copied character link should open the card sheet on arrival on a narrow screen.
   * @param {{ page: string, c: string, q: string }} target @param {{ reloaded: boolean, narrow: boolean }} state */
  function shouldOpenLinkedCard(target, state) {
    return Boolean(target.c && (target.page === '' || target.page === 'variants') && !target.q && !state.reloaded && state.narrow)
  }

  load()
  applyTheme()
  const initialWide = matchMedia(WIDE_QUERY).matches
  /** Whether the bar is in its wide layout. @type {boolean} */
  let wide = $state(initialWide)
  // A shared link to a character shows that character on a phone too: the bare address Copy link
  // gives, on arrival. A finder's preview also puts a character in the address, and a reload keeps
  // whatever the reader had closed.
  const reloaded = /** @type {PerformanceNavigationTiming | undefined} */ (performance.getEntriesByType('navigation')[0])?.type === 'reload'
  if (shouldOpenLinkedCard(route, { reloaded, narrow: !initialWide })) ui.sheet = true
  applyTangut()

  /** @type {HTMLElement | null} */
  let settingsTrigger = $state(null)
  /** @type {HTMLElement | null} */
  let settingsPop = $state(null)
  let sponsorOpen = $state(false)
  let settingsOpen = $state(false)
  let settingsSheetOpen = $state(false)
  /** @type {HTMLDialogElement | null} */
  let settingsDialog = $state(null)
  /** @type {null | { kind: 'more' } | { kind: 'group', label: string }} The open menu: a popover on a wide screen, a sheet on a phone. */
  let menu = $state(null)
  /** @type {HTMLDialogElement | null} */
  let sheet = $state(null)
  /** @type {HTMLDialogElement | null} */
  let cardDialog = $state(null)
  let cardBackdropPressed = false
  let cardClosing = $state(false)
  let cardVisible = $state(false)
  let cardCloseGeneration = 0
  // A transferred message stays readable but should not be announced a second time.
  let cardBoundary = $state(0)
  let toastBoundary = $derived.by(() => { void toast.id; return untrack(() => cardBoundary) })
  let toastLive = $derived(toastBoundary === cardBoundary)
  /** @type {HTMLElement | null} */
  let cardOpeningTrigger = null
  /** The control that opened the menu, so closing it puts the keyboard back there. @type {HTMLElement | null} */
  let menuTrigger = $state(null)
  /** Whether closing the menu should return focus to its button; a link that opens a page keeps the page's focus. */
  let returnFocus = true

  $effect(() => {
    void route.page
    applySeo(route.page)
  })

  // The phone sheet is a real dialog: the browser traps focus in it, closes it on Escape and
  // returns focus to the button that opened it. A wide screen uses a popover instead.
  $effect(() => {
    if (!sheet) return
    if (menu && !wide && !sheet.open) sheet.showModal()
    if ((!menu || wide) && sheet.open) sheet.close()
  })

  // A touch click does not necessarily focus its button before the dialog opens.
  $effect(() => {
    const capture = (/** @type {MouseEvent} */ event) => {
      if (wide || ui.sheet || !(event.target instanceof Element)) return
      const trigger = /** @type {HTMLElement | null} */ (event.target.closest('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
      cardOpeningTrigger = trigger
      setTimeout(() => { if (cardOpeningTrigger === trigger) cardOpeningTrigger = null }, 0)
    }
    addEventListener('click', capture, true)
    return () => removeEventListener('click', capture, true)
  })

  // Keep the dialog modal until its exit finishes, so the background cannot receive focus beneath it.
  $effect(() => {
    const dialog = cardDialog
    const opening = ui.sheet
    const generation = ++cardCloseGeneration
    if (!dialog) return
    if (opening) {
      cardVisible = true
      cardClosing = false
      if (!dialog.open) {
        ++cardBoundary
        if (cardOpeningTrigger?.isConnected) cardOpeningTrigger.focus()
        cardOpeningTrigger = null
        dialog.showModal()
      }
    } else if (dialog.open) {
      cardClosing = true
      tick().then(async () => {
        const animations = dialog.getAnimations().filter(animation =>
          animation instanceof CSSTransition && animation.transitionProperty === 'transform')
        let timer
        await Promise.race([
          Promise.allSettled(animations.map(animation => animation.finished)),
          new Promise(resolve => { timer = setTimeout(resolve, 1000) }),
        ])
        clearTimeout(timer)
        if (generation !== cardCloseGeneration || !dialog.isConnected || ui.sheet) return
        dialog.close()
        ++cardBoundary
        cardClosing = false
        cardVisible = false
      })
    }
  })

  // A character link can disappear when its destination replaces the card contents.
  $effect(() => {
    void route.c
    if (!ui.sheet || !cardDialog) return
    const dialog = cardDialog
    tick().then(() => {
      if (dialog.open && !dialog.contains(document.activeElement)) {
        dialog.querySelector('button')?.focus()
      }
    })
  })

  /** @param {PointerEvent} event */
  function outsideCard(event) {
    if (!cardDialog) return false
    const rect = cardDialog.getBoundingClientRect()
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom
  }

  // Pages that are read rather than searched: they take the full width and carry no character card.
  const READING_PAGES = /** @type {import('./lib/route.svelte.js').Page[]} */ (['about', 'intro', 'gyalrongic', 'dataset', 'codes', 'ocr'])

  // A layout or page change removes the dialog without waiting for its exit animation.
  function resetCard() {
    ++cardCloseGeneration
    if (cardDialog?.open) {
      cardDialog.close()
      ++cardBoundary
    }
    cardClosing = false
    cardVisible = false
    cardBackdropPressed = false
    ui.sheet = false
  }

  // A reading page removes the card; do not reopen its old sheet on history navigation.
  $effect.pre(() => {
    if (READING_PAGES.includes(route.page)) resetCard()
  })

  /** @param {MouseEvent} event @param {import('./lib/route.svelte.js').Page} page @returns {boolean} whether the page changes */
  function nav(event, page) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return false
    event.preventDefault()
    if (page === route.page) return false
    go(page)
    return true
  }

  /** @param {MouseEvent} event @param {{ kind: 'more' } | { kind: 'group', label: string }} next */
  function openMenu(event, next) {
    menuTrigger = /** @type {HTMLElement} */ (event.currentTarget)
    returnFocus = true
    menu = next
  }

  /** @param {boolean} [restore] whether to put the keyboard back on the button */
  function closeMenu(restore = true) {
    returnFocus = restore
    menu = null
    if (restore && wide) menuTrigger?.focus()
  }

  /** @param {string} label */
  const groupOpen = label => menu?.kind === 'group' && menu.label === label

  /** `/` focuses the page's input from anywhere outside a field. @param {KeyboardEvent} event */
  function keys(event) {
    if (isImeKey(event)) return
    const target = /** @type {HTMLElement} */ (event.target)
    const typing = target.closest('input, textarea, [contenteditable]')
    if (event.key === '/' && !typing) {
      const input = /** @type {HTMLElement | null} */ (document.querySelector('[data-primary]'))
      if (input) { event.preventDefault(); input.focus() }
    }
    if (event.key === 'Escape') {
      if (menu) closeMenu()
      if (settingsOpen) closeSettings()
    }
  }

  /** Open the settings: an anchored popover on a wide screen, a sheet on a phone. */
  async function openSettings() {
    if (!wide) {
      settingsSheetOpen = true
      return
    }
    settingsOpen = true
    await tick()
    // The theme is the first control; its checked radio is the group's one tab stop.
    const panel = settingsPop
    const first = /** @type {HTMLElement | null} */ (
      panel?.querySelector('input[type="radio"]:checked') ?? panel?.querySelector('input, select')
    )
    first?.focus()
  }

  /** @param {boolean} [restore] */
  function closeSettings(restore = true) {
    settingsOpen = false
    settingsSheetOpen = false
    if (restore) settingsTrigger?.focus()
  }

  $effect(() => {
    if (!settingsOpen) return
    const outside = (/** @type {PointerEvent} */ event) => {
      if (!(/** @type {HTMLElement} */ (event.target)).closest('.settings')) settingsOpen = false
    }
    addEventListener('pointerdown', outside)
    return () => removeEventListener('pointerdown', outside)
  })

  $effect(() => {
    if (!settingsDialog) return
    if (settingsSheetOpen && !settingsDialog.open) settingsDialog.showModal()
    if (!settingsSheetOpen && settingsDialog.open) settingsDialog.close()
  })

  // Settings belongs to the layout it was opened in: a breakpoint change closes it.
  $effect(() => {
    const wide = matchMedia(WIDE_QUERY)
    const close = () => { if (settingsOpen || settingsSheetOpen) closeSettings(false) }
    wide.addEventListener('change', close)
    return () => wide.removeEventListener('change', close)
  })

  /** @param {FocusEvent} event */
  function settingsBlur(event) {
    const next = /** @type {Node | null} */ (event.relatedTarget)
    if (settingsOpen && next && !(/** @type {HTMLElement} */ (event.currentTarget)).contains(next)) settingsOpen = false
  }

  const readingSystem = $derived(SYSTEMS.find(system => system.key === ui.reading) ?? SYSTEMS[0])

  // Back or forward closes the menu without pulling focus off the page that just opened.
  $effect(() => {
    const close = () => closeMenu(false)
    addEventListener('popstate', close)
    return () => removeEventListener('popstate', close)
  })

  // A menu belongs to the layout it was opened in: a breakpoint change takes it with it.
  $effect(() => {
    const query = matchMedia(WIDE_QUERY)
    const sync = () => {
      resetCard()
      wide = query.matches
      menu = null
    }
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  })

  // A wide-screen menu closes when the pointer goes elsewhere or the keyboard leaves it.
  $effect(() => {
    if (!menu || !wide) return
    const outside = (/** @type {PointerEvent} */ event) => {
      const target = /** @type {HTMLElement} */ (event.target)
      if (!target.closest('.nav-item')) closeMenu(false)
    }
    addEventListener('pointerdown', outside)
    return () => removeEventListener('pointerdown', outside)
  })

  /** @param {FocusEvent} event */
  function menuBlur(event) {
    const next = /** @type {Node | null} */ (event.relatedTarget)
    if (next && !(/** @type {HTMLElement} */ (event.currentTarget)).contains(next)) closeMenu(false)
  }

  /** @param {null | { kind: 'more' } | { kind: 'group', label: string }} state */
  function groupOf(state) {
    if (!state || state.kind !== 'group') return undefined
    const { label } = state
    return GROUPS.find(group => group.label === label)
  }
  const menuGroup = $derived(groupOf(menu))
  const menuPages = $derived(menuGroup ? menuGroup.pages : MORE)
  const menuTitle = $derived(menuGroup ? t(menuGroup.label) : t('nav.more'))
</script>

<svelte:window onkeydown={keys} />

{#snippet caret()}
  <svg class="caret" viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
{/snippet}

<div class="shell">
  <header class="top">
    <div class="site">
      <SiteSelect home={event => nav(event, '')}>
        <span class="mark">
          <span class="badge ui-script" aria-hidden="true">𘅤</span>
          <span class="name">{t('app.name')}</span>
        </span>
      </SiteSelect>
    </div>
    <nav class="finders" aria-label={t('nav.label')}>
      <a href="/" class="primary" class:on={route.page === ''} aria-current={route.page === '' ? 'page' : undefined}
        title={t(PRIMARY.hint)} onclick={event => nav(event, '')}><Icon name={PRIMARY.icon} size={14} stroke={1.6}/><span>{t(PRIMARY.label)}</span></a>
      {#each GROUPS as group, index (group.label)}
        <div class="nav-item" onfocusout={menuBlur}>
          <button type="button" class="nav-group" class:on={group.pages.some(page => page.path === route.page)}
            aria-current={group.pages.some(page => page.path === route.page) ? 'true' : undefined}
            aria-expanded={groupOpen(group.label)} aria-controls={`nav-menu-${index}`}
            onclick={event => groupOpen(group.label) ? closeMenu() : openMenu(event, { kind: 'group', label: group.label })}>
            <Icon name={group.icon} size={14} stroke={1.6}/><span>{t(group.label)}</span>{@render caret()}
          </button>
          {#if groupOpen(group.label)}
            <div class="nav-menu ui-menu" id={`nav-menu-${index}`} role="group" aria-label={t(group.label)}>
              {#each group.pages as page (page.path)}
                <a class="ui-menu-item" href="/{page.path}"
                  aria-current={route.page === page.path ? 'page' : undefined}
                  onclick={event => closeMenu(!nav(event, page.path))}><Icon name={page.icon} size={16}/>
                  <span>{t(page.label)}</span><span class="ui-hint">{t(page.hint)}</span></a>
              {/each}
            </div>
          {/if}
        </div>
      {/each}
      <div class="nav-item" onfocusout={menuBlur}>
        <button type="button" class="nav-group" class:on={MORE.some(page => page.path === route.page)}
          aria-current={MORE.some(page => page.path === route.page) ? 'true' : undefined}
          aria-expanded={menu?.kind === 'more'} aria-controls="nav-menu-more"
          onclick={event => menu?.kind === 'more' ? closeMenu() : openMenu(event, { kind: 'more' })}>
          <Icon name="more" size={14} stroke={1.6}/><span>{t('nav.more')}</span>{@render caret()}
        </button>
        {#if menu?.kind === 'more'}
          <div class="nav-menu ui-menu" id="nav-menu-more" role="group" aria-label={t('nav.more')}>
            {#each MORE as page (page.path)}
              <a class="ui-menu-item" href="/{page.path}"
                aria-current={route.page === page.path ? 'page' : undefined}
                onclick={event => closeMenu(!nav(event, page.path))}><Icon name={page.icon} size={16}/>
                <span>{t(page.label)}</span><span class="ui-hint">{t(page.hint)}</span></a>
            {/each}
          </div>
        {/if}
      </div>
    </nav>
    <div class="aside">
      <label class="reading" title={`${t('reading.system')}: ${systemTitle(readingSystem)}`}>
        <span class="reading-label" aria-hidden="true">{t('reading.system')}</span>
        <span class="reading-icon" aria-hidden="true"><Icon name="reconstruction" size={16}/></span>
        <span class="ui-visually-hidden">{t('reading.system')}</span>
        <span class="ui-select-wrap">
          <select class="ui-select" data-size="sm" value={ui.reading}
            onchange={(/** @type {Event & { currentTarget: HTMLSelectElement }} */ event) => setReading(event.currentTarget.value)}>
            {#each SYSTEMS as entry (entry.key)}<option value={entry.key} title={systemTitle(entry)}>{systemBaseName(entry, i18n.locale)}</option>{/each}
          </select>
        </span>
      </label>
      <button type="button" class="sponsor" title={t('app.sponsor.label')} aria-label={t('app.sponsor.label')} aria-haspopup="dialog" aria-expanded={sponsorOpen} onclick={() => { sponsorOpen = true }}>
        <span class="sponsor-face" aria-hidden="true">
          <img src="/sponsor-face.webp" alt="" width="24" height="24" decoding="async" />
          <svg class="sponsor-heart" viewBox="0 0 24 24"><path d="M12 21s-8.5-5.1-8.5-11.3A4.7 4.7 0 0 1 12 6.9a4.7 4.7 0 0 1 8.5 2.8C20.5 15.9 12 21 12 21Z" /></svg>
        </span>
        <span class="sponsor-label">{t('app.sponsor.label')}</span>
      </button>
      <div class="settings" onfocusout={settingsBlur}>
        <button class="ui-button" data-variant="quiet" data-size="icon" type="button" bind:this={settingsTrigger}
          aria-label={t('settings.label')} title={t('settings.label')} aria-haspopup="dialog"
          aria-expanded={settingsOpen || settingsSheetOpen}
          onclick={() => { settingsOpen || settingsSheetOpen ? closeSettings() : openSettings() }}>
          <Icon name="settings" size={17}/>
        </button>
        {#if settingsOpen}
          <div class="settings-pop ui-popover" role="dialog" aria-label={t('settings.label')} bind:this={settingsPop}>
            <div class="settings-head">
              <h2 class="ui-label"><Icon name="settings" size={14}/>{t('settings.label')}</h2>
              <button class="ui-button" data-variant="quiet" data-size="icon-sm" type="button" aria-label={t('settings.close')} onclick={() => closeSettings()}><Icon name="close" size={16}/></button>
            </div>
            <SettingsRows />
          </div>
        {/if}
      </div>
    </div>
  </header>

  <Writing />

  {#if db.status === 'failed'}
    <p class="fault">{t('app.failed')}</p>
  {:else}
    <div class="body" class:full={READING_PAGES.includes(route.page)}>
      <main class="finder" aria-label={t(PAGES.find(p => p.path === route.page)?.label ?? (route.page === 'variants' ? 'card.variants' : route.page === 'intro' ? 'intro.title' : route.page === 'gyalrongic' ? 'gyalrongic.title' : 'nav.sources'))}>
        {#if route.page === ''}<Find />
        {:else if route.page === 'meaning'}<Meaning />
        {:else if route.page === 'cangjie'}<Cangjie />
        {:else if route.page === 'sijiao'}<Sijiao />
        {:else if route.page === 'reading'}<Reading />
        {:else if route.page === 'fanqie'}<Fanqie />
        {:else if route.page === 'chains'}<Chains />
        {:else if route.page === 'chart'}<Chart />
        {:else if route.page === 'eras'}<Eras />
        {:else if route.page === 'variants'}<Variants />
        {:else if route.page === 'dataset'}<Dataset />
        {:else if route.page === 'texts'}<Texts />
        {:else if route.page === 'transcribe'}<Transcribe />
        {:else if route.page === 'convert'}<Convert />
        {:else if route.page === 'draw'}<Draw />
        {:else if route.page === 'parts'}<Parts />
        {:else if route.page === 'codes'}<Codes />
        {:else if route.page === 'intro'}<Intro />
        {:else if route.page === 'gyalrongic'}<Gyalrongic />
        {:else if route.page === 'ocr'}<Ocr />
        {:else}<About />{/if}
        {#if route.page !== 'about' && route.page !== 'dataset' && route.page !== 'ocr'}
          <footer class="foot ui-hint">
            †
            <a href="/about" title={t('nav.sources.hint')} onclick={event => nav(event, 'about')}>{t('nav.sources')}</a>
            <a href="/dataset/" title={t('nav.dataset.hint')}>{t('nav.dataset')}</a>
            <a href={communityUrl} target="_blank" rel="noreferrer">集字淵藪｜Glyphotheca</a>
            <a href="#feedback" data-feedback-open data-feedback-label>Feedback</a>
          </footer>
        {/if}
      </main>
      {#if !READING_PAGES.includes(route.page)}
        {#if wide}
          <aside class="card" aria-label={t('card.label')}><Card /></aside>
        {:else}
          <dialog class="card" bind:this={cardDialog} data-closing={cardClosing ? '' : undefined} aria-label={t('card.label')}
            oncancel={event => { event.preventDefault(); ui.sheet = false }}
            onpointerdown={event => { cardBackdropPressed = outsideCard(event) }}
            onpointerup={event => { if (cardBackdropPressed && outsideCard(event)) ui.sheet = false; cardBackdropPressed = false }}>
            <Card sheetVisible={ui.sheet || cardVisible} />
            <div class="toast" role="status" aria-live={toastLive ? 'polite' : 'off'}>{#if cardVisible && toast.message}{#key toast.id}<span class="ui-toast">{toast.message}</span>{/key}{/if}</div>
          </dialog>
        {/if}
      {/if}
    </div>
  {/if}

  <nav class="tabs" aria-label={t('nav.label')}>
    <a class="tab" href="/" class:on={route.page === ''} aria-current={route.page === '' ? 'page' : undefined}
      onclick={event => nav(event, '')}><Icon name={PRIMARY.icon} size={18}/><span>{t(PRIMARY.tab)}</span></a>
    {#each GROUPS as group (group.label)}
      <button class="tab" type="button" class:on={group.pages.some(page => page.path === route.page)}
        aria-current={group.pages.some(page => page.path === route.page) ? 'true' : undefined}
        aria-haspopup="dialog" aria-expanded={groupOpen(group.label)}
        onclick={event => openMenu(event, { kind: 'group', label: group.label })}>
        <Icon name={group.icon} size={18}/>
        <span>{t(group.tab)}{@render caret()}</span>
      </button>
    {/each}
    <button class="tab" type="button" class:on={MORE.some(page => page.path === route.page)}
      aria-current={MORE.some(page => page.path === route.page) ? 'true' : undefined}
      aria-haspopup="dialog" aria-expanded={menu?.kind === 'more'}
      onclick={event => openMenu(event, { kind: 'more' })}><Icon name="more" size={18}/><span>{t('nav.more')}</span></button>
  </nav>

  {#if !wide}
    <dialog class="sheet" bind:this={sheet} aria-label={menuTitle}
      onclose={() => { menu = null; if (returnFocus) menuTrigger?.focus(); returnFocus = true }}
      onclick={(/** @type {MouseEvent} */ event) => { if (event.target === sheet) closeMenu() }}>
      <div class="sheet-head">
        <p class="ui-label">{menuTitle}</p>
        <button class="ui-button" data-variant="quiet" data-size="icon-sm" type="button" aria-label={t('nav.menuClose')}
          onclick={() => closeMenu()}><Icon name="close" size={16}/></button>
      </div>
      <div class="sheet-links">
        {#each menuPages as page (page.path)}
          <a class="sheet-link" href="/{page.path}" class:on={route.page === page.path} aria-current={route.page === page.path ? 'page' : undefined}
            onclick={event => closeMenu(!nav(event, page.path))}>
            <Icon name={page.icon} size={18}/>
            <span class="sheet-name">{t(page.label)}</span><span class="ui-hint">{t(page.hint)}</span>
          </a>
        {/each}
      </div>
    </dialog>
  {/if}

  <dialog class="sheet settings-sheet" bind:this={settingsDialog} aria-label={t('settings.label')}
    onclose={() => { settingsSheetOpen = false; settingsTrigger?.focus() }}
    onclick={(/** @type {MouseEvent} */ event) => { if (event.target === settingsDialog) closeSettings() }}>
    <div class="sheet-head">
      <h2 class="ui-label"><Icon name="settings" size={14}/>{t('settings.label')}</h2>
      <button class="ui-button" data-variant="quiet" data-size="icon-sm" type="button" aria-label={t('settings.close')}
        onclick={() => closeSettings()}><Icon name="close" size={16}/></button>
    </div>
    <SettingsRows />
  </dialog>

  <SponsorDialog bind:open={sponsorOpen} />

  <div class="toast" role="status" aria-live={toastLive ? 'polite' : 'off'}>{#if !cardVisible && toast.message}{#key toast.id}<span class="ui-toast">{toast.message}</span>{/key}{/if}</div>
</div>

<style>
  .shell{min-block-size:100dvh;display:flex;flex-direction:column}
  .top{position:sticky;top:0;z-index:var(--ui-z-chrome);display:flex;align-items:center;gap:var(--ui-space-xl);block-size:var(--topbar-h);padding-inline:var(--ui-space-2xl);background:var(--ui-color-surface);border-bottom:1px solid var(--ui-color-border)}
  .site{align-self:stretch}
  .mark{display:flex;align-items:center;gap:var(--ui-space-sm)}
  .badge{display:grid;place-items:center;inline-size:30px;block-size:30px;border-radius:var(--ui-radius-sm);background:var(--ui-color-accent);color:var(--ui-color-on-accent);font-size:21px}
  .name{font-family:var(--ui-font-serif);font-size:17px;font-weight:var(--ui-weight-semibold);letter-spacing:.005em;white-space:nowrap}
  .finders{align-self:stretch;display:flex;align-items:stretch;gap:2px;min-inline-size:0}
  .finders .primary,.finders .nav-group{position:relative;display:flex;align-items:center;gap:4px;padding:0 7px;border:0;background:none;color:var(--ui-color-ink-soft);text-decoration:none;font-family:inherit;font-size:var(--ui-text-sm);font-weight:var(--ui-weight-medium);white-space:nowrap;cursor:pointer}
  .finders .primary:hover,.finders .nav-group:hover,.finders .nav-group[aria-expanded="true"]{color:var(--ui-color-ink);background:var(--ui-color-surface-hover)}
  .finders .primary.on,.finders .nav-group.on{color:var(--ui-color-ink);font-weight:var(--ui-weight-semibold)}
  .finders .primary.on::after,.finders .nav-group.on::after{content:'';position:absolute;inset-inline:var(--ui-space-sm);bottom:0;block-size:2px;background:var(--ui-color-accent)}
  .finders .primary{font-weight:var(--ui-weight-semibold)}
  /* A group opens its finders in a small menu under the bar. */
  .nav-item{position:relative;display:flex;align-items:stretch}
  .nav-menu{position:absolute;inset-block-start:calc(100% + var(--ui-space-2xs));inset-inline-start:0;z-index:var(--ui-z-menu);inline-size:25rem}
  .nav-menu .ui-menu-item{align-items:center;padding:var(--ui-space-sm)}
  .nav-menu .ui-menu-item .ui-hint{margin-inline-start:auto;text-align:end}
  .caret{flex:none;opacity:.55}
  .aside{margin-inline-start:auto;display:flex;align-items:center;gap:var(--ui-space-2xs)}
  .reading{display:flex;align-items:center;gap:var(--ui-space-xs)}
  .reading-label{color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs);white-space:nowrap}
  .reading-icon{display:grid;place-items:center;color:var(--ui-color-ink-muted)}
  /* The finder row needs the label's space until the bar is wide enough for the
     reconstruction and the sponsor together. */
  @media (max-width:1799px){.reading-label{display:none}}
  .reading :global(.ui-select){inline-size:172px}
  /* The sponsor button: a soft pink pill led by the author's face, with a small heart on it that beats. */
  .sponsor{--sp-from:light-dark(#ffe6ef,#3d1a2b);--sp-to:light-dark(#fff0e0,#3a2318);--sp-ink:light-dark(#c2185b,#ffb3cd);--sp-heart:light-dark(#ff4f88,#ff7aa6);--sp-line:light-dark(#ffd0de,#5a2a3f);
    display:inline-flex;align-items:center;gap:var(--ui-space-xs);flex:none;block-size:32px;padding:0 12px 0 4px;border:1px solid var(--sp-line);border-radius:var(--ui-radius-pill);background:linear-gradient(120deg,var(--sp-from),var(--sp-to));color:var(--sp-ink);font:inherit;font-size:var(--ui-text-xs);font-weight:var(--ui-weight-bold);white-space:nowrap;cursor:pointer;transition:transform var(--ui-duration) var(--ui-ease),box-shadow var(--ui-duration) var(--ui-ease)}
  .sponsor:hover,.sponsor:focus-visible{transform:translateY(-1px);box-shadow:0 4px 12px rgb(255 79 136 / .28)}
  .sponsor:active{transform:translateY(0) scale(.97)}
  .sponsor:focus-visible{outline:2px solid var(--ui-color-focus);outline-offset:2px}
  .sponsor-face{position:relative;flex:none;inline-size:24px;block-size:24px}
  .sponsor-face img{display:block;inline-size:100%;block-size:100%;border-radius:50%;object-fit:cover;box-shadow:0 0 0 1.5px light-dark(#fff,#3d1a2b),0 0 0 2.5px var(--sp-line)}
  .sponsor-heart{position:absolute;right:-4px;bottom:-3px;inline-size:12px;block-size:12px;fill:var(--sp-heart);stroke:light-dark(#fff,#3d1a2b);stroke-width:2.5;paint-order:stroke;overflow:visible;transform-origin:50% 60%;animation:sponsor-beat 2.8s ease-in-out infinite}
  .sponsor-label{line-height:1}
  @keyframes sponsor-beat{0%,70%,100%{transform:scale(1)}78%{transform:scale(1.22)}86%{transform:scale(.96)}93%{transform:scale(1.12)}}
  /* On a phone the face alone carries the sponsor. */
  @media (width < 901px){
    .sponsor{justify-content:center;inline-size:32px;padding:0}
    .sponsor-label{display:none}
  }
  @media (prefers-reduced-motion:reduce){.sponsor,.sponsor-heart{animation:none;transition:none}}
  .settings{position:relative}
  .settings-pop{position:absolute;inset-inline-end:0;inset-block-start:calc(100% + var(--ui-space-sm));z-index:var(--ui-z-menu);inline-size:360px;padding:var(--ui-space-2xs) var(--ui-space-lg) var(--ui-space-sm)}
  .settings-head{display:flex;align-items:center;justify-content:space-between;gap:var(--ui-space-sm);padding-block:var(--ui-space-2xs) var(--ui-space-xs);border-bottom:1px solid var(--ui-color-border)}
  .settings-head .ui-label,.sheet-head .ui-label{display:flex;align-items:center;gap:4px}
  .settings-head h2,.sheet-head h2{margin:0}

  .body{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 400px;align-items:start}
  .body.full{grid-template-columns:minmax(0,1fr)}
  .finder{min-inline-size:0;padding:var(--ui-space-3xl) var(--ui-space-4xl) 72px}
  .card{position:sticky;top:var(--topbar-h);block-size:calc(100dvh - var(--topbar-h));overflow:auto;border-inline-start:1px solid var(--ui-color-border);background:var(--ui-color-surface);overscroll-behavior:contain}
  dialog.card{position:fixed;inset:auto 0 0;margin:0;padding:0;inline-size:100%;max-inline-size:none;block-size:min(76dvh,calc(100dvh - 96px));max-block-size:none;border:0;border-start-start-radius:var(--ui-radius-lg);border-start-end-radius:var(--ui-radius-lg);box-shadow:var(--ui-shadow-2);color:var(--ui-color-ink)}
  dialog.card::backdrop{background:var(--ui-color-overlay);overflow:hidden;overscroll-behavior:contain}
  .fault{margin:64px auto;max-inline-size:36em;color:var(--ui-color-danger)}
  .foot{margin-top:var(--ui-space-4xl);font-size:var(--ui-text-2xs);color:var(--ui-color-ink-soft)}
  .foot a{color:inherit;text-underline-offset:2px}
  .tabs{display:none}

  .toast{position:fixed;left:50%;bottom:var(--ui-space-3xl);transform:translateX(-50%);z-index:var(--ui-z-toast);pointer-events:none}

  .sheet{position:fixed;inset:auto 0 0 0;margin:0;overflow:auto;overscroll-behavior:contain;padding:var(--ui-space-lg) var(--ui-space-xl) calc(var(--ui-space-2xl) + env(safe-area-inset-bottom));inline-size:100%;max-inline-size:none;max-block-size:82dvh;border:0;border-top:1px solid var(--ui-color-border-strong);border-radius:var(--ui-radius-2xl) var(--ui-radius-2xl) 0 0;background:var(--ui-color-surface);color:var(--ui-color-ink)}
  .sheet::backdrop{background:var(--ui-color-overlay)}
  .sheet-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--ui-space-sm);padding-inline:var(--ui-space-sm)}
  .sheet-links{display:grid;gap:1px}
  .sheet-link{display:flex;align-items:center;gap:var(--ui-space-md);padding:var(--ui-space-md) var(--ui-space-sm);border-radius:var(--ui-radius-sm);color:var(--ui-color-ink);text-decoration:none}
  .sheet-link:hover,.sheet-link.on{background:var(--ui-color-surface-hover)}
  .sheet-link.on .sheet-name{color:var(--ui-color-accent-ink)}
  .sheet-name{font-size:var(--ui-text-md);font-weight:var(--ui-weight-semibold);white-space:nowrap}

  @media (max-width:1180px){
    .top{gap:var(--ui-space-md);padding-inline:var(--ui-space-xl)}
    .finders .primary,.finders .nav-group{padding-inline:var(--ui-space-xs);font-size:var(--ui-text-xs)}
    .finders .primary.on::after,.finders .nav-group.on::after{inset-inline:var(--ui-space-xs)}
    .reading :global(.ui-select){inline-size:172px}
  }
  /* A tablet keeps every group: the bar takes a second row, and its rule runs the width of the
     page like the row above. The sticky chrome below it follows the new height. */
  @media (min-width:901px) and (max-width:1279px){
    .shell{--topbar-h:96px}
    .top{flex-wrap:wrap;gap:0 var(--ui-space-xl);padding-inline:var(--ui-space-xl);block-size:var(--topbar-h)}
    .site,.aside{block-size:55px}
    .finders{order:3;flex:0 0 100%;block-size:40px;border-top:1px solid var(--ui-color-border)}
    .finders .primary,.finders .nav-group{padding-inline:var(--ui-space-sm);font-size:var(--ui-text-sm)}
    .finders .primary.on::after,.finders .nav-group.on::after{inset-inline:var(--ui-space-sm)}
    /* More is the last control on the row: its menu grows to the left so it stays on screen. */
    #nav-menu-more{inset-inline-start:auto;inset-inline-end:0}
  }
  @media (width < 901px){
    .shell{--topbar-h:54px}
    .top{gap:var(--ui-space-sm);padding-inline:var(--ui-space-lg)}
    .finders{display:none}
    .settings-pop{display:none}
    .aside{gap:2px}
    .reading :global(.ui-select){inline-size:142px;font-size:var(--ui-text-2xs)}
    .body{grid-template-columns:minmax(0,1fr)}
    .finder{padding:var(--ui-space-xl) var(--ui-space-lg) 96px}
    .name{display:none}
    .tabs{position:fixed;inset-inline:0;bottom:0;z-index:var(--ui-z-chrome);display:flex;gap:2px;padding:var(--ui-space-xs) var(--ui-space-sm) calc(var(--ui-space-xs) + env(safe-area-inset-bottom));background:var(--ui-color-surface);border-top:1px solid var(--ui-color-border)}
    .tabs .tab{flex:1 1 0;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:7px 3px;border:0;border-radius:var(--ui-radius-sm);color:var(--ui-color-ink-soft);background:none;text-decoration:none;font-family:inherit;font-size:var(--ui-text-xs);font-weight:var(--ui-weight-medium);white-space:nowrap;cursor:pointer}
    .tabs .tab span{display:inline-flex;align-items:center;gap:1px;line-height:1.15}
    .tabs .tab.on{background:var(--ui-color-accent-soft);color:var(--ui-color-accent-ink)}
    .toast{bottom:calc(76px + env(safe-area-inset-bottom))}
  }
  @media (prefers-reduced-motion:no-preference){
    dialog.card{transition:transform var(--ui-duration) var(--ui-ease)}
    dialog.card[data-closing]{transform:translateY(100%)}
    @starting-style{dialog.card[open]{transform:translateY(100%)}}
  }
</style>
