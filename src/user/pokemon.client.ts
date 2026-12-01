import { BadGatewayException, Injectable } from '@nestjs/common';

@Injectable()
export class PokemonClient {
  private readonly baseUrl = (
    process.env.POKEAPI_URL ?? 'https://pokeapi.co/api/v2'
  ).replace(/\/+$/, '');

  async findName(id: number): Promise<string> {
    try {
      // The signal also covers reading the body.
      const response = await fetch(`${this.baseUrl}/pokemon/${id}`, {
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) throw new Error(`PokéAPI returned ${response.status}`);
      const { name } = (await response.json()) as { name?: unknown };
      if (typeof name !== 'string' || !name) {
        throw new Error('PokéAPI returned no valid name');
      }
      return name;
    } catch (cause) {
      throw new BadGatewayException('PokéAPI request failed', { cause });
    }
  }
}
