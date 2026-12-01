import { PokemonClient } from './pokemon.client.js';

describe('PokemonClient', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([undefined, ''])('requires POKEAPI_URL: %j', (url) => {
    vi.stubEnv('POKEAPI_URL', url);
    expect(() => new PokemonClient()).toThrow('POKEAPI_URL is required');
  });
});
