export class UserResponseDto {
  /**
   * Generated UUID
   * @example '3f0e6a52-8c1d-4b7e-9a64-2d5c8f1b7e90'
   */
  id: string;

  /**
   * Full name
   * @example 'Ada Lovelace'
   */
  name: string;

  /**
   * Email address
   * @example 'ada@example.com'
   */
  email: string;

  /**
   * Password in plain text
   * @example 'pikachu123'
   */
  password: string;

  /**
   * PokéAPI Pokémon IDs
   * @example [25, 1]
   */
  pokemons: number[];
}
