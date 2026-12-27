import {
  IsEmail,
  IsString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsIn,
} from 'class-validator';
import { UserRole } from '@prisma/client';
import { IsStrongPassword } from '../password-policy';

const ALLOWED_ROLES: UserRole[] = [UserRole.PATIENT, UserRole.CAREGIVER];

export class RegisterDto {
  @IsEnum(UserRole, { message: 'Tipo de conta inválido.' })
  @IsIn(ALLOWED_ROLES, { message: 'Tipo de conta não permitido no cadastro.' })
  @IsNotEmpty({ message: 'Forneça o tipo da sua conta.' })
  role: UserRole;

  @IsOptional()
  @IsString()
  name?: string;

  @IsEmail({}, { message: 'Forneça um e-mail válido.' })
  @IsNotEmpty({ message: 'O e-mail é obrigatório.' })
  email: string;

  @IsStrongPassword()
  password: string;
}
