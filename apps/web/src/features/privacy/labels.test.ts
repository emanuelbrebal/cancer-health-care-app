import { describe, expect, it } from 'vitest'
import { formatCount, formatPercent, formatPlainDate, shortRef } from './labels'

describe('rótulos de privacidade', () => {
  it('contagem respeita a supressão', () => {
    expect(formatCount(1234)).toBe('1.234')
    expect(formatCount(0)).toBe('0')
    expect(formatCount('< 5')).toBe('< 5')
    expect(formatCount(null)).toBe('oculto')
  })

  it('percentual ausente vira traço', () => {
    expect(formatPercent(40.5)).toBe('40,5%')
    expect(formatPercent(null)).toBe('—')
  })

  it('data de vigência sem fuso', () => {
    expect(formatPlainDate('2026-11-16')).toBe('16/11/2026')
    expect(formatPlainDate(null)).toBe('não informada')
  })

  it('pseudônimo encurtado', () => {
    expect(shortRef('a'.repeat(64))).toBe(`${'a'.repeat(12)}…`)
    expect(shortRef('abc')).toBe('abc')
  })
})
