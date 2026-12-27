import { IsString } from 'class-validator';
import { IsStrongPassword } from '../password-policy';

export class ChangePasswordDto {
  @IsString()
  currentPassword: string;

  @IsStrongPassword()
  newPassword: string;
}
