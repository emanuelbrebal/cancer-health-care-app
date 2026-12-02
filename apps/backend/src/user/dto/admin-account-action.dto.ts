import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

// Motivo obrigatório para suspender ou excluir uma conta pelo painel (W04-4, W04-6).
// Fica na trilha AdminActionLog: o painel orienta a não escrever dados de saúde aqui.
export class AdminAccountActionDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Informe o motivo.' })
  @MinLength(5, { message: 'Descreva o motivo com pelo menos 5 caracteres.' })
  @MaxLength(500, { message: 'O motivo pode ter até 500 caracteres.' })
  reason: string;
}
