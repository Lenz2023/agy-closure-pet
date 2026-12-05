import test from 'node:test'
import assert from 'node:assert/strict'

import {
  levelOf, formatPercent, formatGigabytes, buildSegments, normalizeScheme,
  PLATE_MAX_ROW_WIDTH, PLATE_FONT_SIZE,
} from '../assets/src/ui/plate-format.js'
import { levelOf as hostLevelOf } from '../lib/hardware.js'

test('客户端与服务端 levelOf 阈值一致', () => {
  for (const value of [null, 0, 40, 74.9, 75, 89.9, 90, 100]) {
    assert.equal(levelOf(value), hostLevelOf(value), 'levelOf(' + value + ')')
  }
})

test('数值格式化：百分比、内存、温度', () => {
  assert.equal(formatPercent(23.4), '23%')
  assert.equal(formatPercent(0), '0%')
  assert.equal(formatPercent(null), '--')
  assert.equal(formatGigabytes(2900 * 1024 * 1024), '2.8G')
  assert.equal(formatGigabytes(null), '--')
})

test('buildSegments 默认只显示 CPU、内存、各 GPU 占用率', () => {
  const segments = buildSegments({
    cpu: 23.4,
    mem: { percent: 80 },
    gpus: [
      { index: 0, usage: 35, temp: 65 },
      { index: 1, usage: 76 },
    ],
  })
  assert.deepEqual(segments.map((s) => s.key), ['cpuUsage', 'ramPercent', 'gpuUsage-0', 'gpuUsage-1'])
  assert.deepEqual(segments.map((s) => s.text), ['CPU 23%', '内存 80%', 'GPU0 35%', 'GPU1 76%'])
  assert.equal(segments[3].level, 'warn')
})

test('显存、温度、频率为独立段，缺失值和未选项各自处理', () => {
  const gb = 1024 ** 3
  const sample = {
    cpu: 86, cpuDetail: { clock: 3800 },
    mem: { used: 12 * gb, total: 32 * gb, percent: 37.5 },
    gpus: [{ index: 0, usage: 35, memUsed: 2.8 * gb, memTotal: 8 * gb, temp: 65 }],
  }
  const segments = buildSegments(sample, ['cpuClock', 'ramAvailable', 'gpuVram', 'gpuTemp', 'gpuFan'])
  assert.deepEqual(segments.map((s) => s.text), ['CPU 频率 3800 MHz', '可用内存 20.0G', '显存 2.8/8.0G', 'GPU 温度 65°C'])
  assert.deepEqual(buildSegments(sample, []), [])
})

test('无样本时隐藏挂牌读数，0% 是有效读数', () => {
  assert.deepEqual(buildSegments(null), [])
  assert.equal(buildSegments({ cpu: 0 })[0].text, 'CPU 0%')
})

test('主题值只接受明确 light/dark，light dark / normal 交给系统', () => {
  assert.equal(normalizeScheme('dark'), 'dark')
  assert.equal(normalizeScheme(' light '), 'light')
  assert.equal(normalizeScheme('light dark'), null)
  assert.equal(normalizeScheme('normal'), null)
  assert.equal(normalizeScheme(''), null)
  assert.equal(normalizeScheme(null), null)
})

test('挂牌排版常量保持紧凑', () => {
  assert.equal(PLATE_MAX_ROW_WIDTH, 250)
  assert.equal(PLATE_FONT_SIZE, 10.5)
})
