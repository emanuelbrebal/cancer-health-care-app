import { NotFoundException } from '@nestjs/common';
import { AdminPrivacyService } from './admin-privacy.service';
import { ConsentService } from './consent.service';
import { percent, suppress, suppressPair } from './privacy-suppression';

// PRD 05 W05-1, W05-2, W05-3, W05-5, W05-6 e regra "< 5".
describe('Privacidade no painel', () => {
  describe('supressão de grupos pequenos', () => {
    it('1 a 4 viram "< 5"; 0 e 5+ aparecem', () => {
      expect([0, 1, 4, 5, 12].map(suppress)).toEqual([0, '< 5', '< 5', 5, 12]);
    });

    it('par complementar: se um lado é pequeno, o outro some (senão sai por subtração)', () => {
      expect(suppressPair(10, 20)).toEqual([10, 20]);
      expect(suppressPair(3, 40)).toEqual(['< 5', null]);
      expect(suppressPair(40, 2)).toEqual([null, '< 5']);
      expect(suppressPair(0, 7)).toEqual([0, 7]);
    });

    it('percentual só com número visível', () => {
      expect(percent(10, 40)).toBe(25);
      expect(percent('< 5', 40)).toBeNull();
      expect(percent(null, 40)).toBeNull();
      expect(percent(0, 0)).toBeNull();
    });
  });

  describe('AdminPrivacyService', () => {
    let prisma: any;
    let service: AdminPrivacyService;

    beforeEach(() => {
      process.env.CONSENT_TERM_VERSION = '2.0';
      process.env.CONSENT_TERM_EFFECTIVE_DATE = '2026-11-16';
      prisma = {
        user: { count: jest.fn().mockResolvedValue(30) },
        $queryRaw: jest.fn().mockResolvedValue([
          {
            purpose: 'HEALTH_DATA',
            termVersion: '2.0',
            granted: true,
            count: 12,
          },
          {
            purpose: 'HEALTH_DATA',
            termVersion: '2.0',
            granted: false,
            count: 6,
          },
          {
            purpose: 'HEALTH_DATA',
            termVersion: '1.0',
            granted: true,
            count: 7,
          },
          { purpose: 'AI_MASCOT', termVersion: '2.0', granted: true, count: 3 },
        ]),
        $transaction: jest.fn((ops) => Promise.all(ops)),
        userDeletionLog: {
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
        },
      };
      const consent = new ConsentService(prisma);
      service = new AdminPrivacyService(prisma, consent);
    });

    afterEach(() => {
      delete process.env.CONSENT_TERM_VERSION;
      delete process.env.CONSENT_TERM_EFFECTIVE_DATE;
    });

    it('conta como concedido só o aceite na versão vigente; o resto é "não concedido"', async () => {
      const summary = await service.summary();
      const health = summary.purposes.find((p) => p.purpose === 'HEALTH_DATA');

      expect(health).toEqual({
        purpose: 'HEALTH_DATA',
        granted: 12,
        notGranted: 18,
        grantedPercent: 40,
        outdated: 7,
      });
    });

    it('finalidade sem nenhum registro: todos como não concedido', async () => {
      const summary = await service.summary();

      expect(
        summary.purposes.find((p) => p.purpose === 'NOTIFICATIONS'),
      ).toMatchObject({ granted: 0, notGranted: 30, grantedPercent: 0 });
    });

    it('grupo pequeno é suprimido junto com o complemento', async () => {
      const summary = await service.summary();

      expect(
        summary.purposes.find((p) => p.purpose === 'AI_MASCOT'),
      ).toMatchObject({
        granted: '< 5',
        notGranted: null,
        grantedPercent: null,
      });
    });

    it('agrupa aceites ativos por versão e marca a vigente, com vigência do .env', async () => {
      const summary = await service.summary();

      expect(summary.termVersion).toBe('2.0');
      expect(summary.termEffectiveDate).toBe('2026-11-16');
      expect(summary.byVersion).toEqual([
        { termVersion: '2.0', current: true, activeGrants: 15 },
        { termVersion: '1.0', current: false, activeGrants: 7 },
      ]);
    });

    it('data de vigência inválida vira null', () => {
      process.env.CONSENT_TERM_EFFECTIVE_DATE = '16/11/2026';
      expect(service.termEffectiveDate).toBeNull();
    });

    it('histórico de conta inexistente → 404', async () => {
      prisma.user.count.mockResolvedValue(0);
      await expect(service.userConsents('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('exclusões paginadas pelo registro pseudonimizado', async () => {
      await service.deletions({ page: 2, limit: 10 });

      expect(prisma.userDeletionLog.findMany).toHaveBeenCalledWith({
        orderBy: [{ deletedAt: 'desc' }, { id: 'asc' }],
        skip: 10,
        take: 10,
      });
    });
  });
});
