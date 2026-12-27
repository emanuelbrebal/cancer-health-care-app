import { describe, expect, it } from 'vitest';
import { MAX_SCHEDULED, planReminders, type PlannedReminder } from './reminderPlan';
import type { Treatment } from './treatmentStorage';

const now = new Date(2026, 11, 28, 10, 0);

const treatment = (over: Partial<Treatment> = {}): Treatment => ({
  id: 't1',
  nome: 'Remédio A',
  frequencia: '8 em 8 horas (3x ao dia)',
  horaInicio: '08:00',
  dataFim: '30/12/2026',
  startDate: '2026-12-28',
  ...over,
});

const dates = (plan: PlannedReminder[]) =>
  plan.filter((r) => r.kind === 'dose').map((r) => (r.when.type === 'date' ? r.when.date : null));

describe('planReminders', () => {
  it('agenda cada dose futura e para no último dia do tratamento', () => {
    expect(dates(planReminders([treatment()], now))).toEqual([
      new Date(2026, 11, 28, 16, 0),
      new Date(2026, 11, 29, 0, 0),
      new Date(2026, 11, 29, 8, 0),
      new Date(2026, 11, 29, 16, 0),
      new Date(2026, 11, 30, 0, 0),
      new Date(2026, 11, 30, 8, 0),
      new Date(2026, 11, 30, 16, 0),
    ]);
  });

  it('não agenda nada para tratamento encerrado', () => {
    expect(planReminders([treatment({ dataFim: '27/12/2026' })], now)).toEqual([]);
  });

  it('avisa às 9h da véspera do término, só se ainda não passou', () => {
    const end = (dataFim: string) =>
      planReminders([treatment({ dataFim })], now).filter((r) => r.kind === 'end').map((r) => r.when);
    expect(end('30/12/2026')).toEqual([{ type: 'date', date: new Date(2026, 11, 29, 9, 0) }]);
    expect(end('29/12/2026')).toEqual([]);
  });

  it('respeita 12 em 12 e 24 em 24 horas', () => {
    const count = (frequencia: string) =>
      dates(planReminders([treatment({ frequencia, dataFim: '29/12/2026' })], now)).length;
    expect(count('12 em 12 horas (2x ao dia)')).toBe(3);
    expect(count('24 em 24 horas (1x ao dia)')).toBe(1);
  });

  it('muda o identificador quando muda o remédio ou o horário', () => {
    const ids = (over: Partial<Treatment>) => new Set(planReminders([treatment(over)], now).map((r) => r.id));
    const base = ids({});
    expect(ids({})).toEqual(base);
    expect([...ids({ nome: 'Remédio B' })].some((id) => base.has(id))).toBe(false);
    expect([...ids({ horaInicio: '09:00' })].filter((id) => id.startsWith('dose')).some((id) => base.has(id))).toBe(false);
  });

  it('usa aviso diário no tratamento que passa do limite e volta a ter data própria na reta final', () => {
    const long = treatment({ dataFim: '28/03/2027' });
    const daily = planReminders([long], now).filter((r) => r.kind === 'dose');
    expect(daily.map((r) => r.when)).toEqual([
      { type: 'daily', hour: 8, minute: 0 },
      { type: 'daily', hour: 16, minute: 0 },
      { type: 'daily', hour: 0, minute: 0 },
    ]);
    const final = planReminders([long], new Date(2027, 2, 20, 10, 0)).filter((r) => r.kind === 'dose');
    expect(final.every((r) => r.when.type === 'date')).toBe(true);
  });

  it('nunca passa do limite do sistema nem deixa tratamento sem lembrete', () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      treatment({ id: `t${i}`, dataFim: i % 2 ? '05/01/2027' : '30/06/2027' }),
    );
    const plan = planReminders(many, now);
    expect(plan.length).toBeLessThanOrEqual(MAX_SCHEDULED);
    expect(new Set(plan.filter((r) => r.kind === 'dose').map((r) => r.treatmentId)).size).toBe(8);
  });

  it('ignora tratamento com data ou horário inválido', () => {
    expect(planReminders([treatment({ dataFim: '' }), treatment({ horaInicio: '' })], now)).toEqual([]);
  });
});
