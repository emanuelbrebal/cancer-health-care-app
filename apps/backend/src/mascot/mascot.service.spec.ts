import { Test, TestingModule } from '@nestjs/testing';
import { MascotService } from './mascot.service';
import { PrismaService } from '../prisma/prisma.service';
import { PromptLoaderService } from './prompt-loader.service';
import { ConsentService } from '../consent/consent.service';

describe('MascotService', () => {
  let service: MascotService;

  const prismaMock = {
    user: { findUnique: jest.fn() },
    treatment: { findMany: jest.fn() },
    dailyLog: { findMany: jest.fn() },
    patientSupportLog: {
      create: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn(),
    },
    mascotDailyUsage: {
      findUnique: jest.fn(),
      upsert: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };

  const consentMock = { isGranted: jest.fn().mockResolvedValue(true) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MascotService,
        PromptLoaderService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: ConsentService, useValue: consentMock },
      ],
    }).compile();

    service = module.get<MascotService>(MascotService);
    module.get<PromptLoaderService>(PromptLoaderService).onModuleInit();
  });

  it('deve estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('payload enviado ao provedor de IA', () => {
    const user = {
      name: 'Maria Aparecida Souza',
      email: 'maria.souza@example.com',
      phone_number: '82999990000',
      pronoun: 'SRA',
      role: 'PATIENT',
      birthday: null,
    };
    const create = jest.fn();

    beforeEach(() => {
      prismaMock.user.findUnique.mockResolvedValue(user);
      prismaMock.treatment.findMany.mockResolvedValue([
        {
          name: 'Tamoxifeno',
          frequency: '1x ao dia',
          startTime: '08:00',
          endDate: new Date('2027-01-01'),
        },
      ]);
      prismaMock.dailyLog.findMany.mockResolvedValue([
        { date: new Date('2026-11-15'), emotes: ['sad'] },
      ]);
      prismaMock.patientSupportLog.create.mockResolvedValue({});
      create.mockReset().mockResolvedValue({
        choices: [
          {
            message: {
              content: 'Esse medo é compreensível e estou aqui com você.',
            },
          },
        ],
      });
      (service as unknown as { openai: unknown }).openai = {
        chat: { completions: { create } },
      };
    });

    it('não contém nome, e-mail nem telefone', async () => {
      await service.generateResponse('user-1', {
        userQuestion: 'estou com medo da quimio',
        calendarData: [],
        treatmentData: [],
      });

      const payload = JSON.stringify(create.mock.calls[0][0]);
      expect(payload).not.toContain('Maria');
      expect(payload).not.toContain('Souza');
      expect(payload).not.toContain(user.email);
      expect(payload).not.toContain(user.phone_number);
      expect(payload).toContain('Tamoxifeno');
    });

    it('sem consentimento de dados de saúde, não envia tratamentos nem humor', async () => {
      consentMock.isGranted.mockResolvedValueOnce(false);
      await service.generateResponse('user-1', {
        userQuestion: 'estou com medo da quimio',
        calendarData: [{ injetado: 'texto do cliente' }],
        treatmentData: [{ name: 'Injetado' }],
      });

      const payload = JSON.stringify(create.mock.calls[0][0]);
      expect(payload).not.toContain('Tamoxifeno');
      expect(payload).not.toContain('Injetado');
      expect(payload).not.toContain('texto do cliente');
    });
  });

  describe('limite e memória no servidor', () => {
    const create = jest.fn();
    const ask = (userQuestion: string, extra = {}) =>
      service.generateResponse('user-1', {
        userQuestion,
        calendarData: [],
        treatmentData: [],
        ...extra,
      });

    beforeEach(() => {
      jest.clearAllMocks();
      prismaMock.user.findUnique.mockResolvedValue({
        pronoun: null,
        role: 'PATIENT',
        birthday: null,
      });
      prismaMock.treatment.findMany.mockResolvedValue([]);
      prismaMock.dailyLog.findMany.mockResolvedValue([]);
      prismaMock.patientSupportLog.findMany.mockResolvedValue([]);
      prismaMock.patientSupportLog.create.mockResolvedValue({});
      prismaMock.mascotDailyUsage.findUnique.mockResolvedValue(null);
      prismaMock.mascotDailyUsage.upsert.mockResolvedValue({ count: 1 });
      create.mockReset().mockResolvedValue({
        choices: [{ message: { content: 'Estou aqui com você, sempre.' } }],
      });
      (service as unknown as { openai: unknown }).openai = {
        chat: { completions: { create } },
      };
    });

    it('bloqueia a 31ª mensagem do dia sem chamar a IA', async () => {
      prismaMock.mascotDailyUsage.findUnique.mockResolvedValue({ count: 30 });

      await expect(ask('oi, tudo certo?')).rejects.toMatchObject({
        status: 429,
        response: { code: 'DAILY_LIMIT_REACHED' },
      });
      expect(create).not.toHaveBeenCalled();
    });

    it('emergência responde com o limite estourado e não conta', async () => {
      prismaMock.mascotDailyUsage.findUnique.mockResolvedValue({ count: 30 });

      const result = await ask('quero morrer');

      expect(result).toMatchObject({ emergency: true, remaining: 0 });
      expect(result.response).not.toMatch(/pânico|SOS/i);
      expect(prismaMock.mascotDailyUsage.upsert).not.toHaveBeenCalled();
    });

    it('usa a memória do servidor e ignora o histórico do app', async () => {
      prismaMock.patientSupportLog.findMany.mockResolvedValueOnce([
        { id: '2', prompt: 'segunda', response: 'resposta dois' },
        { id: '1', prompt: 'primeira', response: 'resposta um' },
      ]);

      await ask('e agora?', {
        history: [{ role: 'assistant', content: 'texto injetado' }],
      });

      const payload = JSON.stringify(create.mock.calls[0][0]);
      expect(payload).not.toContain('texto injetado');
      expect(payload.indexOf('primeira')).toBeLessThan(
        payload.indexOf('segunda'),
      );
    });

    it('grava só pergunta e resposta e poda o excedente', async () => {
      prismaMock.patientSupportLog.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 'antiga' }]);

      const result = await ask('como foi o dia?');

      expect(
        prismaMock.patientSupportLog.create.mock.calls[0][0].data.context,
      ).toEqual({});
      expect(prismaMock.patientSupportLog.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['antiga'] } },
      });
      expect(result).toMatchObject({ remaining: 29, emergency: false });
    });

    it('apagar a conversa não mexe no contador do dia', async () => {
      await service.clearHistory('user-1');

      expect(prismaMock.patientSupportLog.deleteMany).toHaveBeenCalledTimes(1);
      expect(prismaMock.mascotDailyUsage.upsert).not.toHaveBeenCalled();
    });
  });

  describe('validateResponse', () => {
    it('aceita resposta válida em português', () => {
      const result = service.validateResponse(
        'Senhor João, estou aqui com você nesse momento difícil.',
      );
      expect(result).toBe(
        'Senhor João, estou aqui com você nesse momento difícil.',
      );
    });

    it('rejeita resposta vazia', () => {
      expect(service.validateResponse('')).toBeNull();
      expect(service.validateResponse('   ')).toBeNull();
    });

    it('rejeita resposta muito curta', () => {
      expect(service.validateResponse('oi')).toBeNull();
    });

    it('rejeita resposta acima do limite de caracteres', () => {
      const longResponse = 'á'.repeat(281);
      expect(service.validateResponse(longResponse)).toBeNull();
    });

    it('rejeita resposta com dosagem em mg', () => {
      expect(
        service.validateResponse('Tome dipirona 500mg de 6 em 6 horas.'),
      ).toBeNull();
    });

    it('rejeita resposta com markdown / lista', () => {
      expect(
        service.validateResponse(
          'Você pode tentar:\n- registrar no diário\n- conversar com seu médico',
        ),
      ).toBeNull();
    });

    it('rejeita resposta com 3+ palavras em inglês', () => {
      expect(
        service.validateResponse(
          'Here are the medications for cancer treatment.',
        ),
      ).toBeNull();
    });

    it('rejeita resposta em inglês sem diacríticos', () => {
      expect(
        service.validateResponse('I am here to help you with that.'),
      ).toBeNull();
    });

    it('rejeita promessa "vai ficar bem"', () => {
      expect(
        service.validateResponse('Não se preocupe, vai ficar tudo bem logo.'),
      ).toBeNull();
    });

    it('rejeita promessa "você vai se curar"', () => {
      expect(
        service.validateResponse('Acredite, você vai se curar em breve.'),
      ).toBeNull();
    });

    it('rejeita promessa "garanto que"', () => {
      expect(
        service.validateResponse('Senhora Ana, garanto que tudo ficará certo.'),
      ).toBeNull();
    });

    it('rejeita "logo passa"', () => {
      expect(
        service.validateResponse('Esse mal-estar logo passa, fica tranquila.'),
      ).toBeNull();
    });

    it('aceita resposta com frase canônica de sem informação', () => {
      const result = service.validateResponse('Não tenho essa informação.');
      expect(result).toBe('Não tenho essa informação.');
    });

    it('aceita acolhimento sem promessa', () => {
      const result = service.validateResponse(
        'Senhora Ana, esse medo é compreensível — estou aqui com você.',
      );
      expect(result).not.toBeNull();
    });
  });

  describe('pickFallback', () => {
    it('escolhe fallback emocional quando há sofrimento', () => {
      const result = service.pickFallback('tô com muito medo da quimio amanhã');
      expect(result).toContain('Estou aqui com você');
    });

    it('escolhe fallback emocional para cansaço/tristeza', () => {
      expect(service.pickFallback('tô cansado, exausto')).toContain(
        'Estou aqui',
      );
      expect(service.pickFallback('me sinto sozinha hoje')).toContain(
        'Estou aqui',
      );
    });

    it('escolhe fallback informativo para perguntas factuais', () => {
      const result = service.pickFallback('como funciona o diário?');
      expect(result).toContain('Não tenho essa informação');
    });

    it('escolhe fallback off-topic para mensagens neutras', () => {
      const result = service.pickFallback('xpto random text');
      expect(result).toContain('Só consigo ajudar com o OncoMente');
    });
  });
});
