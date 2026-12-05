// dsh-closure-pet — 硬件挂牌的纯排版逻辑（无 DOM）
//
import { DEFAULT_PLATE_METRICS } from '../shared/protocol.js'

export const PLATE_MAX_ROW_WIDTH = 250
export const PLATE_LINE_HEIGHT = 18
export const PLATE_PADDING_Y = 4
export const PLATE_PADDING_X = 8
export const PLATE_GROUP_GAP = 10
export const PLATE_SEGMENT_GAP = 5
export const PLATE_DOT_SIZE = 5
export const PLATE_FONT_SIZE = 10.5

export const LEVEL_WARN = 75
export const LEVEL_ERROR = 90

/** 'dark' / 'light' / 空 / 'light dark' / 'normal' → 'dark' | 'light' | null（null = 交给系统） */
export function normalizeScheme(raw) {
  const text = String(raw === null || raw === undefined ? '' : raw).trim().toLowerCase()
  if (!text || text === 'normal' || text === 'no-preference') return null
  if (text === 'dark') return 'dark'
  if (text === 'light') return 'light'
  if (text.includes('dark') && !text.includes('light')) return 'dark'
  if (text.includes('light') && !text.includes('dark')) return 'light'
  return null
}

export function levelOf(percent) {
  if (percent === null || percent === undefined) return 'idle'
  const value = Number(percent)
  if (!Number.isFinite(value)) return 'idle'
  if (value >= LEVEL_ERROR) return 'error'
  if (value >= LEVEL_WARN) return 'warn'
  return 'ok'
}

export function formatPercent(percent) {
  if (percent === null || percent === undefined) return '--'
  const value = Number(percent)
  if (!Number.isFinite(value)) return '--'
  return Math.round(value) + '%'
}

export function formatGigabytes(bytes) {
  if (bytes === null || bytes === undefined) return '--'
  const value = Number(bytes)
  if (!Number.isFinite(value) || value < 0) return '--'
  return (value / (1024 * 1024 * 1024)).toFixed(1) + 'G'
}

function formatUnit(value, unit) {
  return Number.isFinite(value) ? Math.round(value) + unit : '--'
}

function formatPair(used, total) {
  const left = formatGigabytes(used)
  const right = formatGigabytes(total)
  return left === '--' || right === '--' ? '--' : left.slice(0, -1) + '/' + right
}

function vramPercent(gpu) {
  if (!Number.isFinite(gpu.memUsed) || !Number.isFinite(gpu.memTotal) || gpu.memTotal <= 0) return null
  return gpu.memUsed / gpu.memTotal * 100
}

export function buildSegments(sample, metrics = DEFAULT_PLATE_METRICS) {
  const s = sample || {}
  const selected = new Set(metrics)
  const segments = []
  function add(id, tone, label, value, percent, suffix = '') {
    if (!selected.has(id) || value === '--') return
    const level = percent === undefined ? 'ok' : levelOf(percent)
    segments.push({ key: id + suffix, metric: id, tone, text: label + ' ' + value, level })
  }
  const cpu = s.cpuDetail || {}
  add('cpuUsage', 'cpu', 'CPU', formatPercent(s.cpu), s.cpu)
  add('cpuBusiest', 'cpu', '最忙逻辑核', formatPercent(cpu.busiest), cpu.busiest)
  add('cpuClock', 'cpu', 'CPU 频率', formatUnit(cpu.clock, ' MHz'))
  add('cpuThreads', 'cpu', '逻辑处理器', formatUnit(cpu.threads, ''))
  add('cpuModel', 'cpu', 'CPU', cpu.model || '--')

  const mem = s.mem || {}
  const available = Number.isFinite(mem.total) && Number.isFinite(mem.used) ? mem.total - mem.used : null
  add('ramPercent', 'mem', '内存', formatPercent(mem.percent), mem.percent)
  add('ramUsed', 'mem', '内存', formatPair(mem.used, mem.total), mem.percent)
  add('ramAvailable', 'mem', '可用内存', formatGigabytes(available))
  add('ramTotal', 'mem', '内存总量', formatGigabytes(mem.total))

  const gpus = Array.isArray(s.gpus) ? s.gpus : []
  for (let i = 0; i < gpus.length; i++) {
    const gpu = gpus[i] || {}
    const index = Number.isFinite(gpu.index) ? gpu.index : i
    const label = gpus.length > 1 ? 'GPU' + index : 'GPU'
    const memory = gpus.length > 1 ? '显存' + index : '显存'
    const percent = vramPercent(gpu)
    const addGpu = (id, name, value, usage) => add(id, 'gpu', name, value, usage, '-' + index)
    addGpu('gpuUsage', label, formatPercent(gpu.usage), gpu.usage)
    addGpu('gpuVramPercent', memory, formatPercent(percent), percent)
    addGpu('gpuVram', memory, formatPair(gpu.memUsed, gpu.memTotal), percent)
    addGpu('gpuTemp', label + ' 温度', formatUnit(gpu.temp, '°C'))
    addGpu('gpuClock', label + ' 频率', formatUnit(gpu.clock, ' MHz'))
    addGpu('gpuMemClock', memory + '频率', formatUnit(gpu.memClock, ' MHz'))
    addGpu('gpuMemActivity', memory + '读写', formatPercent(gpu.memActivity), gpu.memActivity)
    addGpu('gpuPower', label + ' 功耗', formatUnit(gpu.power, ' W'))
    addGpu('gpuPowerLimit', label + ' 功耗上限', formatUnit(gpu.powerLimit, ' W'))
    addGpu('gpuFan', label + ' 风扇', formatPercent(gpu.fan))
    addGpu('gpuState', label + ' 状态', gpu.state || '--')
    addGpu('gpuModel', label, gpu.name || '--')
  }
  return segments
}
