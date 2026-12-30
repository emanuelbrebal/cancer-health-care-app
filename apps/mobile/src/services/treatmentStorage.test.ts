import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProgress, getTreatmentDates, type Treatment } from './treatmentStorage';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));

const treatment = (startDate: string, dataFim: string): Treatment => ({
  id: '1',
  nome: 'Exemplo',
  frequencia: '1x ao dia',
  horaInicio: '08:00',
  startDate,
  dataFim,
});

// 21h30 de 25/11 em São Paulo.
beforeEach(() => {
  process.env.TZ = 'America/Sao_Paulo';
  vi.useFakeTimers({ now: new Date('2026-11-26T00:30:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getTreatmentDates', () => {
  it('lista os dias do início ao término, inclusive', () => {
    expect(getTreatmentDates(treatment('2026-11-29', '01/12/2026'))).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
    ]);
  });

  it('devolve lista vazia sem data de término', () => {
    expect(getTreatmentDates(treatment('2026-11-25', ''))).toEqual([]);
  });
});

describe('getProgress', () => {
  it('conta o dia local, mesmo depois das 21h', () => {
    expect(getProgress(treatment('2026-11-25', '04/12/2026'))).toBe(10);
  });

  it('chega a 100% só no dia do término', () => {
    expect(getProgress(treatment('2026-11-17', '26/11/2026'))).toBe(90);
    expect(getProgress(treatment('2026-11-16', '25/11/2026'))).toBe(100);
  });
});
