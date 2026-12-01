export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  pokemons: number[];
}

export type UserWithPokemonNames = Omit<User, 'pokemons'> & {
  pokemons: string[];
};
