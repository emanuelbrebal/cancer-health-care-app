import { Injectable, NotFoundException } from '@nestjs/common';
import { ConsentPurpose, UserRole } from '@prisma/client';
import { pageArgs, Paginated } from 'common/pagination/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { ConsentService } from './consent.service';
import { Count, percent, suppress, suppressPair } from './privacy-suppression';

// Contas que usam o app; o ADMIN só opera o painel e fica fora dos agregados.
const APP_ROLES: UserRole[] = ['PATIENT', 'CAREGIVER'];

interface LatestRow {
  purpose: ConsentPurpose;
  termVersion: string;
  granted: boolean;
  count: number;
}

export interface PurposeSummary {
  purpose: ConsentPurpose;
  granted: Count;
  notGranted: Count;
  grantedPercent: number | null;
  /** Aceites ainda marcados como concedidos, mas em versão anterior do termo (W05-2). */
  outdated: Count;
}

// Visão de conformidade do painel (PRD 05): só agregados e registros pseudonimizados.
// Nada aqui escreve consentimento (W05-4).
@Injectable()
export class AdminPrivacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly consent: ConsentService,
  ) {}

  /** W05-6: data de vigência do termo, de CONSENT_TERM_EFFECTIVE_DATE (AAAA-MM-DD). */
  get termEffectiveDate(): string | null {
    const raw = process.env.CONSENT_TERM_EFFECTIVE_DATE?.trim();
    if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    return Number.isNaN(Date.parse(raw)) ? null : raw;
  }

  async summary() {
    const population = await this.prisma.user.count({
      where: { role: { in: APP_ROLES } },
    });
    // Registro mais recente por pessoa e finalidade, agregado no banco.
    const rows = await this.prisma.$queryRaw<LatestRow[]>`
      SELECT t.purpose, t."termVersion", t.granted, COUNT(*)::int AS count
      FROM (
        SELECT DISTINCT ON (cr."userId", cr.purpose) cr.purpose, cr."termVersion", cr.granted
        FROM consent_records cr
        JOIN "User" u ON u.id = cr."userId"
        WHERE u.role IN ('PATIENT', 'CAREGIVER')
        ORDER BY cr."userId", cr.purpose, cr."createdAt" DESC
      ) t
      GROUP BY t.purpose, t."termVersion", t.granted`;

    const current = this.consent.termVersion;
    const purposes: PurposeSummary[] = Object.values(ConsentPurpose).map(
      (purpose) => {
        const mine = rows.filter((r) => r.purpose === purpose && r.granted);
        const granted = sum(mine.filter((r) => r.termVersion === current));
        const outdated = sum(mine.filter((r) => r.termVersion !== current));
        const [shownGranted, shownNotGranted] = suppressPair(
          granted,
          population - granted,
        );
        return {
          purpose,
          granted: shownGranted,
          notGranted: shownNotGranted,
          grantedPercent: percent(shownGranted, population),
          outdated: suppress(outdated),
        };
      },
    );

    const versions = new Map<string, number>();
    for (const r of rows.filter((row) => row.granted)) {
      versions.set(r.termVersion, (versions.get(r.termVersion) ?? 0) + r.count);
    }
    const byVersion = [...versions.entries()]
      .sort(([a], [b]) => b.localeCompare(a, 'pt-BR', { numeric: true }))
      .map(([termVersion, n]) => ({
        termVersion,
        current: termVersion === current,
        activeGrants: suppress(n),
      }));

    return {
      termVersion: current,
      termEffectiveDate: this.termEffectiveDate,
      population: suppress(population),
      purposes,
      byVersion,
    };
  }

  /** W05-3: estado atual e histórico de uma conta, sem supressão (a conta já é identificada). */
  async userConsents(userId: string) {
    const exists = await this.prisma.user.count({ where: { id: userId } });
    if (!exists) throw new NotFoundException('Usuário não encontrado.');
    const [current, history] = await Promise.all([
      this.consent.getState(userId),
      this.consent.history(userId),
    ]);
    return { current, history };
  }

  /** W05-5: registro de exclusões. Só o identificador pseudonimizado, sem e-mail nem nome. */
  async deletions(query: { page: number; limit: number }): Promise<
    Paginated<{
      id: string;
      userRef: string;
      role: string;
      reason: string | null;
      deletedAt: Date;
    }>
  > {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.userDeletionLog.findMany({
        orderBy: [{ deletedAt: 'desc' }, { id: 'asc' }],
        ...pageArgs(query),
      }),
      this.prisma.userDeletionLog.count(),
    ]);
    return { items, total, page: query.page, limit: query.limit };
  }
}

function sum(rows: LatestRow[]) {
  return rows.reduce((total, r) => total + r.count, 0);
}
