import { describe, expect, it } from 'vitest'
import { newPasswordSchema, passwordError } from './password'

describe('passwordError', () => {
  it.each(['Onco@1', 'Senha@123', 'Çedilha#9a'])('aceita %s', (password) => {
    expect(passwordError(password)).toBeUndefined()
  })

  it.each([
    ['On@1a', '6 caracteres ou mais'],
    ['senha@123', 'letra maiúscula'],
    ['SENHA@123', 'letra minúscula'],
    ['Senha@abc', 'número'],
    ['Senhaç123', 'símbolo'],
  ])('%s: aponta só o que falta', (password, missing) => {
    expect(passwordError(password)).toBe(`Falta na senha: ${missing}.`)
  })

  it('o formulário mostra a mesma mensagem', async () => {
    await expect(newPasswordSchema().validate('senha')).rejects.toThrow(passwordError('senha'))
    await expect(newPasswordSchema().validate('')).rejects.toThrow()
    await expect(newPasswordSchema().validate('Senha@123')).resolves.toBe('Senha@123')
  })
})
