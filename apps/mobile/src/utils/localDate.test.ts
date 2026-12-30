import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, apiDateToKey, diffInDays, parseDateKey, todayLocal, toLocalDateKey } from './localDate';

// Fuso fixo: o público do app está em UTC-3.
const setTimezone = (timezone = 'America/Sao_Paulo') => {
  process.env.TZ = timezone;
};

// 21h30 de 25/11 em São Paulo; 09h30 de 26/11 em Tóquio.
const LATE_NIGHT_UTC = '2026-11-26T00:30:00Z';

beforeEach(() => {
  setTimezone();
  vi.useFakeTimers({ now: new Date(LATE_NIGHT_UTC) });
});

afterEach(() => {
  vi.useRealTimers();
  setTimezone();
});

describe('datas locais em America/Sao_Paulo', () => {
  it('roda no fuso fixado pelo teste', () => {
    expect(new Date().getTimezoneOffset()).toBe(180);
  });

  it('considera o dia do aparelho, não o dia UTC', () => {
    expect(todayLocal()).toBe('2026-11-25');
  });

  it('aceita um instante injetado', () => {
    expect(todayLocal(new Date('2026-11-26T03:00:00Z'))).toBe('2026-11-26');
  });

  it('preenche mês e dia com zero à esquerda', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('interpreta a chave como meia-noite local', () => {
    const date = parseDateKey('2026-11-25');
    expect(date.getDate()).toBe(25);
    expect(date.getHours()).toBe(0);
  });

  it('lê o dia de um campo @db.Date da API', () => {
    expect(apiDateToKey('2026-11-26T00:00:00.000Z')).toBe('2026-11-26');
    expect(apiDateToKey(new Date('2026-11-26T12:00:00.000Z'))).toBe('2026-11-26');
  });

  it('soma dias de calendário atravessando mês e ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('conta dias de calendário entre chaves', () => {
    expect(diffInDays('2026-11-25', '2026-12-01')).toBe(6);
    expect(diffInDays('2026-12-01', '2026-11-25')).toBe(-6);
    expect(diffInDays('2026-11-25', '2026-11-25')).toBe(0);
  });
});

describe('datas locais em Asia/Tokyo', () => {
  beforeEach(() => {
    setTimezone('Asia/Tokyo');
  });

  it('acompanha o fuso do aparelho', () => {
    expect(new Date().getTimezoneOffset()).toBe(-540);
    expect(todayLocal()).toBe('2026-11-26');
  });
});

describe('horário de verão (America/New_York)', () => {
  beforeEach(() => {
    setTimezone('America/New_York');
  });

  it('não pula nem repete dia na virada', () => {
    // Prova de que a virada existe neste fuso: UTC-5 antes, UTC-4 depois.
    expect(parseDateKey('2026-03-08').getTimezoneOffset()).toBe(300);
    expect(parseDateKey('2026-03-09').getTimezoneOffset()).toBe(240);
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(diffInDays('2026-03-07', '2026-03-09')).toBe(2);
  });
});
