import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';

const names: Record<string, string> = {
  '/pokemon/1': 'bulbasaur',
  '/pokemon/4': 'charmander',
  '/pokemon/25': 'pikachu',
};

export async function startFakePokeApi() {
  const requests: string[] = [];
  const handlers = new Map<string, RequestListener>();
  const server = createServer((req, res) => {
    const path = req.url ?? '';
    requests.push(path);
    const handler = handlers.get(path);
    if (handler) return handler(req, res);
    const name = names[path];
    res.writeHead(name ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(name ? { name } : {}));
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    respond(path: string, handler: RequestListener) {
      handlers.set(path, handler);
    },
    reset() {
      handlers.clear();
      requests.length = 0;
    },
    close() {
      return new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      });
    },
  };
}
