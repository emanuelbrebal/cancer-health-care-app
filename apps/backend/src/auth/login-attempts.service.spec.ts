import {
  LOGIN_LOCK_MINUTES,
  LoginAttemptsService,
  MAX_LOGIN_FAILURES,
} from './login-attempts.service';

const EMAIL = 'pessoa@teste.com';

describe('LoginAttemptsService', () => {
  let service: LoginAttemptsService;

  const fail = (times: number, email = EMAIL) => {
    for (let i = 0; i < times; i++) service.start(email);
  };

  beforeEach(() => {
    jest.useFakeTimers();
    service = new LoginAttemptsService();
  });

  afterEach(() => jest.useRealTimers());

  it('bloqueia depois de 5 tentativas, com 429 e código próprio', () => {
    fail(MAX_LOGIN_FAILURES - 1);
    expect(service.isLocked(EMAIL)).toBe(false);
    fail(1);
    expect(service.isLocked(EMAIL)).toBe(true);
    expect(() => service.start(EMAIL)).toThrow(
      expect.objectContaining({
        status: 429,
        response: expect.objectContaining({ code: 'LOGIN_LOCKED' }),
      }),
    );
  });

  it('libera depois de 15 minutos, sem prorrogar por novas tentativas', () => {
    fail(MAX_LOGIN_FAILURES);
    jest.advanceTimersByTime((LOGIN_LOCK_MINUTES - 1) * 60_000);
    expect(() => service.start(EMAIL)).toThrow();
    jest.advanceTimersByTime(60_000);
    expect(service.isLocked(EMAIL)).toBe(false);
    expect(() => service.start(EMAIL)).not.toThrow();
  });

  it('acertar a senha ou redefinir zera a contagem', () => {
    fail(MAX_LOGIN_FAILURES);
    service.clear(EMAIL);
    expect(service.isLocked(EMAIL)).toBe(false);
    fail(MAX_LOGIN_FAILURES - 1);
    expect(service.isLocked(EMAIL)).toBe(false);
  });

  it('trata o mesmo e-mail com outra grafia como uma conta só e não afeta as demais', () => {
    fail(MAX_LOGIN_FAILURES, ' Pessoa@Teste.com ');
    expect(service.isLocked(EMAIL)).toBe(true);
    expect(service.isLocked('outra@teste.com')).toBe(false);
  });

  it('descarta entradas vencidas quando a lista cresce', () => {
    for (let i = 0; i < 1000; i++) service.start(`p${i}@teste.com`);
    jest.advanceTimersByTime((LOGIN_LOCK_MINUTES + 1) * 60_000);
    service.start(EMAIL);
    expect((service as any).attempts.size).toBe(1);
  });
});
