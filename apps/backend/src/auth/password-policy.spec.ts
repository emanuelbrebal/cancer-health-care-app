import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { IsStrongPassword, PASSWORD_MESSAGE } from './password-policy';

class Dto {
  @IsStrongPassword()
  password: string;
}

const errors = (password: unknown) =>
  validateSync(plainToInstance(Dto, { password })).flatMap((e) =>
    Object.values(e.constraints ?? {}),
  );

describe('IsStrongPassword', () => {
  it.each(['Onco@1', 'Senha@123', 'Çedilha#9a', 'com Espaço 1!'])(
    'aceita %s',
    (password) => expect(errors(password)).toEqual([]),
  );

  it.each([
    ['curta', 'On@1a'],
    ['sem maiúscula', 'senha@123'],
    ['sem minúscula', 'SENHA@123'],
    ['sem número', 'Senha@abc'],
    ['sem símbolo', 'Senha123'],
    ['letra acentuada não é símbolo', 'Senhaç123'],
    ['espaço não é símbolo', 'Senha 123'],
    ['vazia', ''],
  ])('recusa: %s', (_, password) =>
    expect(errors(password)).toContain(PASSWORD_MESSAGE),
  );

  it('recusa valor que não é texto', () => {
    expect(errors(undefined).length).toBeGreaterThan(0);
    expect(errors(123456).length).toBeGreaterThan(0);
  });
});
