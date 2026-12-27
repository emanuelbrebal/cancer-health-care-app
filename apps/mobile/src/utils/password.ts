// Mesma regra da API (apps/backend/src/auth/password-policy.ts) e do painel web.
const RULES: [RegExp, string][] = [
  [/^.{6,}$/, '6 caracteres ou mais'],
  [/[A-ZÀ-ÖØ-Þ]/, 'letra maiúscula'],
  [/[a-zß-öø-ÿ]/, 'letra minúscula'],
  [/\d/, 'número'],
  [/[^A-Za-zÀ-ÖØ-öø-ÿ\d\s]/, 'símbolo'],
];

// O tamanho mínimo já aparece no placeholder; assim a dica cabe em uma linha.
export const PASSWORD_HINT = 'Use maiúscula, minúscula, número e símbolo.';

/** Diz só o que falta na senha; undefined quando ela atende à regra. */
export function passwordError(password: string): string | undefined {
  const missing = RULES.filter(([rule]) => !rule.test(password)).map(([, label]) => label);
  return missing.length ? `Falta na senha: ${missing.join(', ')}.` : undefined;
}
