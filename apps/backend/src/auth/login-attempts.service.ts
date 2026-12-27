import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_LOCK_MINUTES = 15;

const LOCK_MS = LOGIN_LOCK_MINUTES * 60 * 1000;
const SWEEP_SIZE = 1000;

interface Attempts {
  count: number;
  expiresAt: number;
}

// Bloqueio temporário por e-mail, somado ao limite por IP do @Throttle. Vale também para e-mail
// sem conta, para o bloqueio não revelar quem está cadastrado. Fica em memória, como o
// throttler: reiniciar a API zera a contagem, e mais de uma instância exigiria um
// armazenamento compartilhado para os dois.
@Injectable()
export class LoginAttemptsService {
  private readonly attempts = new Map<string, Attempts>();

  // Conta antes de conferir a senha: pedidos simultâneos não passam do limite.
  start(email: string) {
    if (this.isLocked(email)) throw this.lockedError();
    this.sweep();
    this.attempts.set(this.key(email), {
      count: (this.current(email)?.count ?? 0) + 1,
      expiresAt: Date.now() + LOCK_MS,
    });
  }

  clear(email: string) {
    this.attempts.delete(this.key(email));
  }

  isLocked(email: string) {
    return (this.current(email)?.count ?? 0) >= MAX_LOGIN_FAILURES;
  }

  lockedError() {
    return new HttpException(
      {
        message: `Acesso bloqueado por ${LOGIN_LOCK_MINUTES} minutos após ${MAX_LOGIN_FAILURES} tentativas. Para entrar antes, use "Esqueci minha senha".`,
        code: 'LOGIN_LOCKED',
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private key(email: string) {
    return email.trim().toLowerCase();
  }

  private current(email: string) {
    const entry = this.attempts.get(this.key(email));
    return entry && entry.expiresAt > Date.now() ? entry : undefined;
  }

  private sweep() {
    if (this.attempts.size < SWEEP_SIZE) return;
    const now = Date.now();
    for (const [key, { expiresAt }] of this.attempts) {
      if (expiresAt <= now) this.attempts.delete(key);
    }
  }
}
