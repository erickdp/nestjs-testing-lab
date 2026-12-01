import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  Min,
  ValidateBy,
} from 'class-validator';

// Unlike NotContains, this leaves non-string values to IsString.
const NoNullCharacters = () =>
  ValidateBy({
    name: 'noNullCharacters',
    validator: {
      validate: (value: unknown) =>
        typeof value !== 'string' || !value.includes('\0'),
      defaultMessage: () => '$property must not contain null characters',
    },
  });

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
  @NoNullCharacters()
  name: string;

  /**
   * Email address
   * @example 'ada@example.com'
   */
  @IsEmail()
  email: string;

  /**
   * Password in plain text
   * @example 'pikachu123'
   */
  @IsString()
  @IsNotEmpty()
  @NoNullCharacters()
  password: string;

  /**
   * PokéAPI Pokémon IDs
   * @example [25, 1]
   */
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  // The largest value a Postgres integer can hold.
  @Max(2147483647, { each: true })
  pokemons: number[];
}
