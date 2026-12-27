import * as Yup from 'yup'

// Mesma regra da API (apps/backend/src/auth/password-policy.ts) e do app.
const RULES: [RegExp, string][] = [
  [/^.{6,}$/, '6 caracteres ou mais'],
  [/[A-ZÀ-ÖØ-Þ]/, 'letra maiúscula'],
  [/[a-zß-öø-ÿ]/, 'letra minúscula'],
  [/\d/, 'número'],
  [/[^A-Za-zÀ-ÖØ-öø-ÿ\d\s]/, 'símbolo'],
]

export const PASSWORD_HINT = 'Mínimo de 6 caracteres, com maiúscula, minúscula, número e símbolo.'

/** Diz só o que falta na senha; undefined quando ela atende à regra. */
export function passwordError(password: string): string | undefined {
  const missing = RULES.filter(([rule]) => !rule.test(password)).map(([, label]) => label)
  return missing.length ? `Falta na senha: ${missing.join(', ')}.` : undefined
}

export const newPasswordSchema = () =>
  Yup.string()
    .required('Informe a nova senha.')
    .test('strong', (value, context) => {
      const message = passwordError(value ?? '')
      return message ? context.createError({ message }) : true
    })
