import { readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';

// Point the disposable Next.js server at this proxy instead of its local Supabase URL.
const [upstream, port, fixture] = process.argv.slice(2);
const origin = new URL(upstream);
if (
  origin.protocol !== 'http:' ||
  origin.hostname !== '127.0.0.1' ||
  !fixture
) {
  throw new Error(
    'Use a disposable loopback Supabase stack and a fixture file.',
  );
}

const errors = {
  rate: [429, 'over_request_rate_limit'],
  timeout: [408, 'request_timeout'],
  unavailable: [503, 'unexpected_failure'],
};

createServer((incoming, outgoing) => {
  const fault = readFileSync(fixture, 'utf8').trim();
  if (
    fault === 'logout-unavailable' &&
    incoming.method === 'POST' &&
    incoming.url === '/auth/v1/logout?scope=local'
  ) {
    outgoing.writeHead(503, { 'Content-Type': 'application/json' });
    outgoing.end(JSON.stringify({ message: 'Local logout fixture' }));
    return;
  }
  if (incoming.url === '/auth/v1/user') {
    if (fault === 'network') {
      incoming.socket.destroy();
      return;
    }
    const error = errors[fault];
    if (error) {
      const [status, code] = error;
      outgoing.writeHead(status, {
        'Content-Type': 'application/json',
        'X-Supabase-API-Version': '2024-01-01',
      });
      outgoing.end(JSON.stringify({ code, message: 'Local identity fixture' }));
      return;
    }
  }

  const headers = { ...incoming.headers, host: origin.host };
  if (
    fault === 'agenda-without-jwt' &&
    incoming.url === '/rest/v1/rpc/get_agenda_week_snapshot'
  ) {
    delete headers.authorization;
  }
  const forwarded = request(
    {
      hostname: origin.hostname,
      port: origin.port,
      path: incoming.url,
      method: incoming.method,
      headers,
    },
    (response) => {
      if (
        fault === 'income-create-drop-response' &&
        incoming.method === 'POST' &&
        incoming.url === '/rest/v1/rpc/create_income' &&
        response.statusCode >= 200 &&
        response.statusCode < 300
      ) {
        response.on('end', () => outgoing.destroy());
        response.resume();
        return;
      }
      outgoing.writeHead(response.statusCode, response.headers);
      response.pipe(outgoing);
    },
  );
  forwarded.on('error', () => {
    outgoing.writeHead(502).end();
  });
  incoming.pipe(forwarded);
}).listen(Number(port), '127.0.0.1');
