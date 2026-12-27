import { IsString } from 'class-validator';
import { IsStrongPassword } from '../password-policy';

export class ResetPasswordDto {
  @IsString()
  token: string;

  @IsStrongPassword()
  newPassword: string;
}
