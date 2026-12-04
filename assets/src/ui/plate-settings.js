import { normalizePlateMetrics, PLATE_METRIC_GROUPS, PLATE_METRIC_IDS } from '../shared/protocol.js'
import { buildSegments } from './plate-format.js'

export function createPlateSettings(settings, onChange, readSample, getSample) {
  let panel
  let anchor
  let trigger
  let status
  let done
  const options = new Map()
  const groups = []

  function sync() {
    const selected = new Set(normalizePlateMetrics(settings.plateMetrics))
    for (const [id, { checkbox, card }] of options) {
      checkbox.checked = selected.has(id)
      card.style.borderColor = checkbox.checked ? '#858bff' : 'rgba(255,255,255,.14)'
      card.style.background = checkbox.checked ? 'rgba(125,134,255,.19)' : 'rgba(255,255,255,.04)'
    }
  }

  function build() {
    panel = document.createElement('section')
    panel.id = 'dsh-closure-pet-plate-settings'
    panel.setAttribute('aria-labelledby', 'dsh-closure-pet-plate-heading')
    panel.style.cssText = [
      'position:fixed', 'z-index:2147482004', 'box-sizing:border-box', 'display:none',
      'width:min(320px,calc(100vw - 16px))', 'max-height:calc(100vh - 16px)', 'overflow-y:auto',
      'padding:12px', 'border-radius:10px', 'border:1px solid rgba(255,255,255,.16)',
      'background:#1a1c24', 'color:#e7eaf3', 'font:12px/1.5 ui-sans-serif,system-ui,"Microsoft YaHei",sans-serif',
      'box-shadow:0 10px 30px rgba(0,0,0,.45)', 'pointer-events:auto',
    ].join(';')
    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px'
    const title = document.createElement('strong')
    title.id = 'dsh-closure-pet-plate-heading'
    title.textContent = '挂牌内容'
    title.style.fontSize = '14px'
    done = document.createElement('button')
    done.type = 'button'
    done.textContent = '完成'
    done.style.cssText = 'padding:3px 9px;border-radius:6px;border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit;font:inherit;cursor:pointer'
    done.addEventListener('click', () => { close(); trigger.focus() })
    header.appendChild(title)
    header.appendChild(done)
    panel.appendChild(header)
    status = document.createElement('p')
    status.style.cssText = 'margin:8px 0 0;color:#b9c1d8'
    status.setAttribute('role', 'status')
    panel.appendChild(status)

    for (const [index, { label, metrics }] of PLATE_METRIC_GROUPS.entries()) {
      const heading = document.createElement('h3')
      heading.id = 'dsh-closure-pet-plate-group-' + index
      heading.textContent = label
      heading.style.cssText = 'font-size:12px;font-weight:600;margin:10px 0 5px;color:#b9c1d8'
      panel.appendChild(heading)
      const grid = document.createElement('div')
      grid.setAttribute('role', 'group')
      grid.setAttribute('aria-labelledby', heading.id)
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px'
      for (const [id, name] of metrics) {
        const card = document.createElement('label')
        card.style.cssText = 'display:flex;align-items:center;gap:5px;padding:5px 6px;min-height:22px;overflow-wrap:anywhere;border:1px solid;border-radius:5px;cursor:pointer'
        const checkbox = document.createElement('input')
        checkbox.type = 'checkbox'
        checkbox.value = id
        checkbox.style.cssText = 'margin:0;flex:none;accent-color:#858bff'
        checkbox.addEventListener('change', () => {
          settings.plateMetrics = [...options].filter(([, option]) => option.checkbox.checked).map(([key]) => key)
          sync()
          onChange()
        })
        const text = document.createElement('span')
        text.textContent = name
        card.appendChild(checkbox)
        card.appendChild(text)
        grid.appendChild(card)
        options.set(id, { checkbox, card })
      }
      panel.appendChild(grid)
      groups.push({ heading, grid, metrics })
    }
    document.body.appendChild(panel)
  }

  function isOpen() {
    return panel?.style.display === 'block'
  }

  function reposition() {
    if (!isOpen()) return
    const bounds = anchor.getBoundingClientRect()
    const width = panel.offsetWidth
    const gap = 8
    let left = bounds.right + gap
    if (left + width > window.innerWidth - gap) {
      const otherSide = bounds.left - width - gap
      left = otherSide >= gap ? otherSide : Math.max(gap, window.innerWidth - width - gap)
    }
    panel.style.left = Math.round(left) + 'px'
    panel.style.top = Math.round(Math.max(gap, Math.min(bounds.top, window.innerHeight - panel.offsetHeight - gap))) + 'px'
  }

  function close() {
    if (!panel) return
    panel.style.display = 'none'
    trigger?.setAttribute('aria-expanded', 'false')
  }

  function update(sample, loading = false) {
    if (!isOpen()) return
    const available = new Set(buildSegments(sample, PLATE_METRIC_IDS).map((segment) => segment.metric))
    for (const [id, { card }] of options) card.style.display = available.has(id) ? 'flex' : 'none'
    for (const { heading, grid, metrics } of groups) {
      const visible = metrics.some(([id]) => available.has(id))
      heading.style.display = visible ? 'block' : 'none'
      grid.style.display = visible ? 'grid' : 'none'
    }
    status.textContent = available.size ? '' : loading ? '正在读取硬件指标…' : '当前没有可用的硬件读数'
    status.style.display = available.size ? 'none' : 'block'
    reposition()
  }

  function toggle(parent, button) {
    if (isOpen()) { close(); return }
    if (!panel) build()
    anchor = parent
    trigger = button
    sync()
    panel.style.display = 'block'
    trigger.setAttribute('aria-expanded', 'true')
    const sample = getSample?.()
    update(sample, !sample)
    readSample?.().then((next) => { if (!next && !getSample?.()) update(null) })
    done.focus({ preventScroll: true })
  }

  return {
    toggle, close, reposition, update,
    contains: (target) => !!(isOpen() && target && panel.contains(target)),
    dispose() { panel?.remove() },
  }
}
