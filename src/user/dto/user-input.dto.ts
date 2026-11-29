import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class UserInputDto {
  /**
   * Full name
   * @example 'Ada Lovelace'
   */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  name: string;

  /**
   * Email address
   * @example 'ada@example.com'
   */
  @IsEmail()
  email: string;
}
