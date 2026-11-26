import { describe, expect, it } from 'vitest';
import { calcStreak } from './diaryStreak';

const TODAY = '2026-11-25';

describe('calcStreak', () => {
  it('conta os dias seguidos terminando hoje', () => {
    expect(calcStreak(['2026-11-25', '2026-11-24', '2026-11-23'], TODAY)).toBe(3);
  });

  it('mantém a sequência quando hoje ainda não foi registrado', () => {
    expect(calcStreak(['2026-11-24', '2026-11-23'], TODAY)).toBe(2);
  });

  it('zera quando hoje e ontem não têm registro', () => {
    expect(calcStreak(['2026-11-23'], TODAY)).toBe(0);
    expect(calcStreak([], TODAY)).toBe(0);
  });

  it('para no primeiro dia sem registro', () => {
    expect(calcStreak(['2026-11-25', '2026-11-23'], TODAY)).toBe(1);
  });

  it('não depende da ordem da lista', () => {
    expect(calcStreak(['2026-11-23', '2026-11-25', '2026-11-24'], TODAY)).toBe(3);
  });

  it('atravessa a virada de mês', () => {
    expect(calcStreak(['2026-12-01', '2026-11-30', '2026-11-29'], '2026-12-01')).toBe(3);
  });
});
