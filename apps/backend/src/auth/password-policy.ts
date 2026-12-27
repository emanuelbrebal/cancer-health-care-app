import { applyDecorators } from '@nestjs/common';
import { IsString, Matches } from 'class-validator';

// Mesma regra no app (src/utils/password.ts) e no painel (src/features/auth/password.ts).
// Vale só ao criar ou trocar a senha: quem já tem uma senha antiga continua entrando com ela.
// Letra acentuada conta como letra; símbolo é o que não for letra, número nem espaço.
const PASSWORD_PATTERN =
  /^(?=.*[a-zß-öø-ÿ])(?=.*[A-ZÀ-ÖØ-Þ])(?=.*\d)(?=.*[^A-Za-zÀ-ÖØ-öø-ÿ\d\s]).{6,}$/;

export const PASSWORD_MESSAGE =
  'A senha precisa ter 6 caracteres ou mais, com letra maiúscula, letra minúscula, número e símbolo.';

export const IsStrongPassword = () =>
  applyDecorators(
    IsString(),
    Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE }),
  );
