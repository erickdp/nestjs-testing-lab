import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, ValidateBy } from 'class-validator';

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
  // Unlike NotContains, this leaves non-string values to IsString.
  @ValidateBy({
    name: 'noNullCharacters',
    validator: {
      validate: (value: unknown) =>
        typeof value !== 'string' || !value.includes('\0'),
      defaultMessage: () => 'name must not contain null characters',
    },
  })
  name: string;

  /**
   * Email address
   * @example 'ada@example.com'
   */
  @IsEmail()
  email: string;
}
