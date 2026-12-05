import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { EventEmitter, once } from 'node:events';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import bodyParser from 'body-parser';
import express from 'express';
import appSrc from '../app.js';

test('HTTP contract', async (t) => {
  const http = {
    get(target, options, onResponse) {
      const request = new EventEmitter();
      request.destroy = () => {};
      queueMicrotask(() => onResponse(Readable.from([target.href])));
      return request;
    },
  };
  const server = appSrc(express, bodyParser, createReadStream, crypto, http).listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (path, options) => {
    const response = await fetch(base + path, { redirect: 'manual', ...options });
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
    assert.equal(response.headers.get('access-control-allow-methods'), 'GET,POST,PUT,PATCH,OPTIONS,DELETE');
    return response;
  };

  assert.equal(await (await request('/login/')).text(), 'mrrufrus');
  const preflight = await request('/login/', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://node-server.ru',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'ngrok-skip-browser-warning',
    },
  });
  assert.ok(preflight.ok);
  assert.ok(preflight.headers.get('access-control-allow-headers')
    .toLowerCase().split(',').map((header) => header.trim()).includes('ngrok-skip-browser-warning'));

  assert.equal(await (await request('/other/', { method: 'DELETE' })).text(), 'mrrufrus');
  const code = await request('/code/');
  assert.equal(code.status, 200);
  assert.match(code.headers.get('content-type'), /^text\/plain\b/);
  assert.equal(await code.text(), await readFile(new URL('../app.js', import.meta.url), 'utf8'));
  assert.equal(await (await request('/sha1/hello/')).text(), 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d');

  const addr = 'http://example.com/data?q=1';
  const query = '?' + new URLSearchParams({ addr });
  const redirect = await request('/req' + query, { method: 'POST' });
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), '/req/' + query);
  assert.equal(await (await request('/req/' + query)).text(), addr);
  assert.equal(await (await request('/req/', { method: 'POST', body: new URLSearchParams({ addr }) })).text(), addr);
  assert.equal(await (await request('/req/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ addr }),
  })).text(), addr);
  assert.equal((await request('/req/')).status, 400);
});
