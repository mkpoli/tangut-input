<script>
  // Comparative records (Tibetan loans & calques, Sanskrit loans & dhāraṇīs, Qing-era Xīfān Yìyǔ
  // vocabularies) followed by the Gyalrongic literature reading list.
  import { t } from '../lib/i18n.svelte.js'
  import { GROUPS, LITERATURE } from '../lib/gyalrongic-literature.js'
  import {
    COMPARISON_GROUPS,
    COMPARISON_ENTRIES,
    comparisonSource,
    filterComparisons,
  } from '../lib/comparisons.js'
  import { link } from '../lib/route.svelte.js'
  import { db, gloss, readingOf } from '../lib/db.svelte.js'
  import { ui } from '../lib/ui.svelte.js'
  import G from '../ui/G.svelte'

  const ready = $derived(db.status === 'ready')

  /** @type {'all' | import('../lib/comparisons.js').ComparisonGroupId} */
  let selectedGroup = $state('all')
  let query = $state('')

  const groupCounts = $derived.by(() => {
    /** @type {Record<string, number>} */
    const counts = { all: COMPARISON_ENTRIES.length }
    for (const g of COMPARISON_GROUPS) {
      counts[g.id] = COMPARISON_ENTRIES.filter(e => e.group === g.id).length
    }
    return counts
  })

  const filtered = $derived(filterComparisons(COMPARISON_ENTRIES, selectedGroup, query))
</script>

<article class="ui-page gyalrongic" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('gyalrongic.title')}</h1>
    <p class="ui-page-intro">{t('gyalrongic.intro')}</p>
  </header>

  <nav class="groups" aria-label={t('gyalrongic.toc')}>
    <a href="#comparisons"><span>{t('gyalrongic.comp.nav')}</span><span class="ui-count">{COMPARISON_ENTRIES.length}</span></a>
    {#each GROUPS as group (group.id)}
      <a href={`#${group.id}`}><span>{t(`gyalrongic.group.${group.id}`)}</span><span class="ui-count">{LITERATURE[group.id].length}</span></a>
    {/each}
  </nav>

  <section class="group comparisons" id="comparisons" aria-labelledby="comparisons-heading">
    <h2 class="heading" id="comparisons-heading">{t('gyalrongic.comp.title')}</h2>
    <p class="names">{t('gyalrongic.comp.intro')}</p>

    <div class="comp-controls">
      <div class="comp-tabs" role="group" aria-label={t('gyalrongic.comp.filter')}>
        <button
          type="button"
          aria-pressed={selectedGroup === 'all'}
          class="comp-tab"
          class:active={selectedGroup === 'all'}
          onclick={() => { selectedGroup = 'all' }}
        >
          <span>{t('gyalrongic.comp.group.all')}</span>
          <span class="ui-count">{groupCounts.all}</span>
        </button>
        {#each COMPARISON_GROUPS as g (g.id)}
          <button
            type="button"
            aria-pressed={selectedGroup === g.id}
            class="comp-tab"
            class:active={selectedGroup === g.id}
            onclick={() => { selectedGroup = g.id }}
          >
            <span>{t(`gyalrongic.comp.group.${g.id}`)}</span>
            <span class="ui-count">{groupCounts[g.id]}</span>
          </button>
        {/each}
      </div>

      <div class="comp-search">
        <input
          type="search"
          class="ui-input"
          bind:value={query}
          placeholder={t('gyalrongic.comp.searchPlaceholder')}
          aria-label={t('gyalrongic.comp.searchPlaceholder')}
        />
        <span class="comp-count ui-hint">{t('gyalrongic.comp.showing', { count: filtered.length })}</span>
      </div>
    </div>

    {#if selectedGroup !== 'all'}
      <p class="comp-note">{t(`gyalrongic.comp.note.${selectedGroup}`)}</p>
    {/if}

    {#if filtered.length === 0}
      <p class="comp-empty ui-hint">{t('gyalrongic.comp.empty')}</p>
    {:else}
      <div class="comp-table-wrap">
        <table class="comp-table">
          <thead>
            <tr>
              <th scope="col">{t('gyalrongic.comp.col.variety')}</th>
              <th scope="col">{t('gyalrongic.comp.col.headword')}</th>
              <th scope="col">{t('gyalrongic.comp.col.original')}</th>
              <th scope="col">{t('gyalrongic.comp.col.hanGloss')}</th>
              <th scope="col">{t('gyalrongic.comp.col.tangut')}</th>
              <th scope="col">{t('gyalrongic.comp.col.source')}</th>
            </tr>
          </thead>
          <tbody>
            {#each filtered as entry (entry.id)}
              {@const src = comparisonSource(entry.source)}
              <tr>
                <td class="col-variety">
                  <span class="ui-tag">{t(`gyalrongic.comp.short.${entry.group}`)}</span>
                  <span class="cat ui-hint">{entry.category}</span>
                  {#if entry.route}
                    <span class="route ui-tag">{t(`gyalrongic.comp.route.${entry.route}`)}</span>
                  {/if}
                </td>
                <td class="col-head">
                  <strong class="head-zh" lang="zh-Hant">{entry.headZh}</strong>
                  <span class="head-en">{entry.glossEn}</span>
                </td>
                <td class="col-orig">
                  {#if entry.tibetan}
                    <div class="script-pair">
                      <span class="bo-script" lang="bo">{entry.tibetan}</span>
                      {#if entry.wylie}<span class="ui-mono roman">{entry.wylie}</span>{/if}
                    </div>
                  {/if}
                  {#if entry.sanskrit}
                    <div class="script-pair">
                      <span class="sa-script" lang="sa">{entry.sanskrit}</span>
                      {#if entry.iast}<span class="ui-mono roman">{entry.iast}</span>{/if}
                    </div>
                  {/if}
                </td>
                <td class="col-han">
                  {#if entry.hanGloss}<span class="han-gloss" lang="zh-Hant">{entry.hanGloss}</span>{/if}
                  {#if entry.recon}<span class="ui-mono recon">{entry.recon}</span>{/if}
                  {#if !entry.hanGloss && !entry.recon}<span class="ui-hint">—</span>{/if}
                </td>
                <td class="col-tangut">
                  {#if entry.tangut}
                    <div class="tangut-cell">
                      <div class="tangut-glyphs">
                        {#each [...entry.tangut] as ch, idx (idx)}
                          {@const sound = ready ? readingOf(ch, ui.reading) : ''}
                          <a
                            class="ui-tile tangut-btn"
                            href={link('', ch)}
                            title={(ready && gloss(ch)) || ch}
                          >
                            <G char={ch} />
                            {#if sound}<span class="ui-tile-sound">{sound}</span>{/if}
                          </a>
                        {/each}
                      </div>
                      {#if entry.gong}<span class="ui-mono gong">*{entry.gong}</span>{/if}
                    </div>
                  {:else}
                    <span class="ui-hint">—</span>
                  {/if}
                </td>
                <td class="col-source">
                  <div class="src-loc">
                    {#if src}
                      <a href={src.url} target="_blank" rel="noopener noreferrer">{entry.locator}</a>
                    {:else}
                      <span>{entry.locator}</span>
                    {/if}
                  </div>
                  <p class="src-note">{entry.note}</p>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  {#each GROUPS as group (group.id)}
    <section class="group" id={group.id}>
      <h2 class="heading">{t(`gyalrongic.group.${group.id}`)}</h2>
      {#if group.names}<p class="names">{group.names}</p>{/if}
      <ol class="works" role="list">
        {#each LITERATURE[group.id] as work (work.url)}
          <li>
            <p class="work-title"><a href={work.url} target="_blank" rel="noreferrer">{work.title}</a>{#if work.gloss}{' '}<span class="gloss">({work.gloss})</span>{/if}</p>
            <p class="work-meta">{work.authors}{work.year ? `, ${work.year}` : ''}. {work.where}. <span class="ui-tag">{t(`gyalrongic.kind.${work.kind}`)}</span>{#if work.free}{' '}<span class="ui-tag free">{t('gyalrongic.free')}</span>{/if}</p>
          </li>
        {/each}
      </ol>
    </section>
  {/each}
</article>

<style>
  .gyalrongic{gap:var(--ui-space-2xl);padding-bottom:var(--ui-space-5xl)}
  .groups{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs)}
  .groups a{display:flex;align-items:baseline;gap:var(--ui-space-xs);padding:6px 12px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md);color:var(--ui-color-ink-soft);font-size:var(--ui-text-sm);text-decoration:none}
  .groups a:hover{border-color:var(--ui-color-accent);color:var(--ui-color-ink)}
  .groups .ui-count{font-size:var(--ui-text-2xs)}
  .group{display:flex;flex-direction:column;gap:var(--ui-space-xs);scroll-margin-block-start:calc(var(--topbar-h) + var(--writing-h) + var(--ui-space-lg))}
  .heading{font-family:var(--ui-font-serif);font-size:var(--ui-text-xl);font-weight:var(--ui-weight-semibold);line-height:1.3}
  .names{margin:0;color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs);line-height:1.6}

  .comp-controls{display:flex;flex-direction:column;gap:var(--ui-space-sm);margin-top:var(--ui-space-xs)}
  .comp-tabs{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs)}
  .comp-tab{display:inline-flex;align-items:baseline;gap:var(--ui-space-xs);padding:6px 12px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md);background:transparent;color:var(--ui-color-ink-soft);font-size:var(--ui-text-sm);cursor:pointer}
  .comp-tab:hover{border-color:var(--ui-color-accent);color:var(--ui-color-ink)}
  .comp-tab.active{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft,color-mix(in srgb,var(--ui-color-accent) 12%,transparent));color:var(--ui-color-accent-ink,var(--ui-color-ink));font-weight:var(--ui-weight-medium)}
  .comp-tab .ui-count{font-size:var(--ui-text-2xs)}
  .comp-search{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-sm)}
  .comp-search .ui-input{flex:1 1 260px;max-width:440px}
  .comp-count{font-size:var(--ui-text-xs)}
  .comp-note{margin:0;padding:var(--ui-space-sm) var(--ui-space-md);border-left:3px solid var(--ui-color-accent);background:var(--ui-color-surface-soft,var(--ui-color-surface));color:var(--ui-color-ink-soft);font-size:var(--ui-text-xs);line-height:1.6;border-radius:0 var(--ui-radius-sm) var(--ui-radius-sm) 0}
  .comp-empty{padding:var(--ui-space-lg) 0}

  .comp-table-wrap{overflow-x:auto;margin-top:var(--ui-space-xs);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md)}
  .comp-table{width:100%;border-collapse:collapse;font-size:var(--ui-text-sm);text-align:left}
  .comp-table th{padding:10px 12px;border-bottom:1px solid var(--ui-color-border);background:var(--ui-color-surface-soft,var(--ui-color-surface));color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs);font-weight:var(--ui-weight-medium);white-space:nowrap}
  .comp-table td{padding:10px 12px;border-top:1px solid var(--ui-color-border);vertical-align:top}
  .col-variety{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:96px}
  .col-variety .cat{font-size:var(--ui-text-2xs)}
  .col-variety .route{font-size:var(--ui-text-2xs);border-color:var(--ui-color-accent);color:var(--ui-color-accent-ink,var(--ui-color-ink))}
  .col-head{min-width:110px}
  .head-zh{display:block;font-family:var(--ui-font-serif);font-weight:var(--ui-weight-semibold);color:var(--ui-color-ink)}
  .head-en{display:block;color:var(--ui-color-ink-soft);font-size:var(--ui-text-xs);margin-top:2px}
  .col-orig{min-width:155px}
  .script-pair{display:flex;flex-direction:column;gap:2px}
  .script-pair + .script-pair{margin-top:6px}
  .bo-script{font-family:'Noto Serif Tibetan','Noto Sans Tibetan',Kailasa,'Microsoft Himalaya','Jomolhari',serif;font-size:1.18em;line-height:1.45;color:var(--ui-color-ink)}
  .sa-script{font-size:1.08em;line-height:1.4;color:var(--ui-color-ink)}
  .roman{font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .col-han{min-width:110px}
  .han-gloss{display:block;color:var(--ui-color-ink)}
  .recon{display:block;font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft);margin-top:2px}
  .col-tangut{min-width:110px}
  .tangut-cell{display:flex;flex-direction:column;gap:4px;align-items:flex-start}
  .tangut-glyphs{display:flex;flex-wrap:wrap;gap:4px;--ui-tile-size:42px}
  .tangut-btn{min-width:42px;text-decoration:none}
  .gong{font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .col-source{min-width:180px;max-width:300px}
  .src-loc{font-size:var(--ui-text-xs);font-weight:var(--ui-weight-medium)}
  .src-loc a{color:var(--ui-color-accent-ink,var(--ui-color-ink));text-underline-offset:3px}
  .src-note{margin:3px 0 0;color:var(--ui-color-ink-soft);font-size:var(--ui-text-xs);line-height:1.5}

  .works{display:grid;margin:var(--ui-space-sm) 0 0;padding:0;list-style:none}
  .works li{display:grid;gap:var(--ui-space-2xs);padding-block:var(--ui-space-md);border-top:1px solid var(--ui-color-border)}
  .works p{margin:0}
  .work-title{font-family:var(--ui-font-serif);font-size:var(--ui-text-md);line-height:1.45;overflow-wrap:anywhere}
  .work-title a{color:var(--ui-color-ink);text-underline-offset:3px;text-decoration-color:var(--ui-color-border-strong,var(--ui-color-border))}
  .work-title a:hover{color:var(--ui-color-accent-ink);text-decoration-color:currentColor}
  .gloss{color:var(--ui-color-ink-soft);font-size:var(--ui-text-sm)}
  .work-meta{color:var(--ui-color-ink-soft);font-size:var(--ui-text-xs);line-height:1.55}
  .free{border-color:var(--ui-color-accent);color:var(--ui-color-accent-ink)}
  :global(html[lang='ko']) .work-title,
  :global(html[lang='ko']) .ui-page-intro{word-break:keep-all}
</style>
