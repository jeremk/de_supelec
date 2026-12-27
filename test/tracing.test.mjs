// The start command of production, exporting to a local OpenTelemetry collector.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';

const PORT = 34000 + Math.floor(Math.random() * 2000);
const START = JSON.parse(fs.readFileSync('package.json', 'utf8')).scripts.start;
const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';
const EDGE_SPAN = '00f067aa0ba902b7';
const headers = { traceparent: `00-${TRACE}-${EDGE_SPAN}-01` };

test('HTTP requests and room entries continue the trace of the edge, and SIGTERM still stops the server', { timeout: 30000 }, async (t) => {
  const spans = [];
  const paths = new Set();
  let resource = null;
  let onExport = () => {};
  const collector = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    paths.add(req.url);
    for (const r of JSON.parse(body).resourceSpans ?? []) {
      resource = r.resource;
      for (const s of r.scopeSpans) spans.push(...s.spans);
    }
    onExport();
    setTimeout(() => res.writeHead(200, { 'content-type': 'application/json' }).end('{}'), 100);
  }).listen(0);
  await once(collector, 'listening');
  t.after(() => collector.close());

  const server = spawn(START, {
    shell: true, // like npm
    detached: true, // its own process group, to clean up the shell and the server together
    env: {
      ...process.env, PORT: String(PORT), NODE_ENV: 'production',
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://localhost:${collector.address().port}`,
      OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json',
      OTEL_SERVICE_NAME: 'game', OTEL_SERVICE_VERSION: 'abc123',
      OTEL_METRICS_EXPORTER: 'none', OTEL_LOGS_EXPORTER: 'none',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* already stopped */ } });
  await once(server.stdout, 'data');

  assert.equal((await fetch(`http://localhost:${PORT}/`, { headers })).status, 200);
  for (const msg of [{ t: 'create', name: 'Alice' }, { t: 'join', code: 'NOPE', name: 'Bob' }]) {
    const ws = new WebSocket(`ws://localhost:${PORT}/ws`, { headers });
    await once(ws, 'open');
    ws.send(JSON.stringify(msg));
    await once(ws, 'message');
  }

  // Alice is still connected and the last spans are not exported yet.
  // The signal comes twice, from Railway and from npm: here the second one comes during the export.
  const exited = once(server, 'exit');
  onExport = () => server.kill('SIGTERM');
  server.kill('SIGTERM');
  assert.deepEqual(await exited, [0, null]);

  const attribute = (list, key) => Object.values(list.find((a) => a.key === key)?.value ?? {})[0];
  assert.deepEqual(spans.map((s) => s.name).sort(), ['GET', 'room create', 'room join']);
  for (const s of spans) {
    assert.equal(s.traceId, TRACE, s.name);
    assert.equal(s.parentSpanId, EDGE_SPAN, s.name);
    assert.equal(s.kind, 2, `${s.name} is a server span`);
  }
  assert.equal(attribute(spans.find((s) => s.name === 'room create').attributes, 'game.players'), 1);
  assert.equal(attribute(spans.find((s) => s.name === 'room join').attributes, 'game.refused'), 'notfound');
  assert.equal(attribute(resource.attributes, 'service.name'), 'game');
  assert.equal(attribute(resource.attributes, 'service.version'), 'abc123');
  assert.deepEqual([...paths], ['/v1/traces'], 'Railway accepts traces only');
});
