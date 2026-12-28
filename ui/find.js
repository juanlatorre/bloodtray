// Find on page. WebKit's own search reports neither how many matches there are nor which one is
// selected, so this one collects the visible text, matches it, and paints with the CSS Custom
// Highlight API (which changes nothing in the page). Runs in the app's own script world.
// step: 0 starts a search, 1 and -1 move; an empty query clears it.
globalThis.bloodtrayFind = (query, step) => {
  const ALL = 'bloodtray-find'
  const ACTIVE = 'bloodtray-find-active'
  const state = (globalThis.bloodtrayFindState ??= { at: null, styled: false })
  if (!query || !document.body) {
    CSS.highlights.delete(ALL)
    CSS.highlights.delete(ACTIVE)
    state.at = null
    return null
  }
  if (!state.styled) {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(
      `::highlight(${ALL}) { background-color: #ffe066; color: #000 }
       ::highlight(${ACTIVE}) { background-color: #ff9632; color: #000 }`,
    )
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    state.styled = true
  }

  // Visible text, with a NUL where one block ends and the next begins, so that no match crosses it
  const blocks = new Map()
  const blockOf = (el) => {
    if (!blocks.has(el)) {
      const inline = /^(inline$|contents$|ruby)/.test(getComputedStyle(el).display)
      blocks.set(el, inline && el.parentElement ? blockOf(el.parentElement) : el)
    }
    return blocks.get(el)
  }
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) => {
      if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA|SELECT)$/.test(node.nodeName)) return NodeFilter.FILTER_REJECT
      return getComputedStyle(node).display === 'none' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    },
  )
  const nodes = []
  const starts = []
  let text = ''
  let block = null
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType !== Node.TEXT_NODE) {
      if (node.nodeName === 'BR') text += '\0'
      continue
    }
    const parent = node.parentElement
    if (!node.data || !parent || getComputedStyle(parent).visibility !== 'visible') continue
    if (blockOf(parent) !== block) {
      block = blockOf(parent)
      text += '\0'
    }
    nodes.push(node)
    starts.push(text.length)
    text += node.data
  }

  const words = query.trim() ? query.split(/\s+/) : [' ']
  const pattern = words.map((w) => w.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('\\s+')
  const place = (offset) => {
    let lo = 0
    let hi = starts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (starts[mid] <= offset) lo = mid
      else hi = mid - 1
    }
    return [nodes[lo], offset - starts[lo]]
  }
  const matches = []
  for (const hit of text.matchAll(new RegExp(pattern, 'giu'))) {
    if (!hit[0]) continue
    const range = new Range()
    range.setStart(...place(hit.index))
    const [node, at] = place(hit.index + hit[0].length - 1)
    range.setEnd(node, at + 1)
    if (range.getClientRects().length) matches.push(range)
  }

  const all = new Highlight()
  for (const range of matches) all.add(range)
  CSS.highlights.set(ALL, all)
  if (!matches.length) {
    CSS.highlights.delete(ACTIVE)
    return JSON.stringify({ active: 0, total: 0 })
  }

  // Go on from the last active match while it is still in the page, or from what is on screen
  let index
  if (state.at?.startContainer.isConnected) {
    index = matches.findIndex((r) => r.compareBoundaryPoints(Range.START_TO_START, state.at) >= 0)
    const same = index >= 0 && matches[index].compareBoundaryPoints(Range.START_TO_START, state.at) === 0
    if (index < 0) index = step < 0 ? matches.length - 1 : 0
    else if (step < 0) index -= 1
    else if (step > 0 && same) index += 1
  } else {
    index = Math.max(0, matches.findIndex((r) => r.getBoundingClientRect().top >= 0))
  }
  index = (index + matches.length) % matches.length

  const active = new Highlight(matches[index])
  active.priority = 1
  CSS.highlights.set(ACTIVE, active)
  state.at = matches[index].cloneRange()
  matches[index].startContainer.parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  return JSON.stringify({ active: index + 1, total: matches.length })
}
