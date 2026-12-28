import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../src/app/api/sendEmail/route.js', import.meta.url), 'utf8');

async function handler({ captcha = { success: true }, captchaStatus = 200, sendError = null } = {}) {
  const calls = { verify: [], email: [] };
  const context = vm.createContext({
    Response, AbortSignal,
    console: { error() {} },
    process: { env: {
      RESEND_API_KEY: 'test-only', TURNSTILE_SECRET_KEY: 'test-secret',
      EMAIL_FROM: 'sender@example.com', EMAIL_TO: 'recipient@example.com',
    } },
    fetch: async (url, options) => {
      calls.verify.push({ url, ...options });
      return Response.json(captcha, { status: captchaStatus });
    },
  });
  const resend = new vm.SyntheticModule(['Resend'], function () {
    this.setExport('Resend', class {
      emails = { send: async (email) => {
        calls.email.push(email);
        return { error: sendError };
      } };
    });
  }, { context });
  const route = new vm.SourceTextModule(source, { context });
  await route.link((specifier) => {
    assert.equal(specifier, 'resend');
    return resend;
  });
  await route.evaluate();
  return { post: route.namespace.POST, calls };
}

const valid = { name: 'Visitor', email: 'visitor@example.com', message: 'Hello', captchaToken: 'token&response=other' };
const request = (body) => new Request('http://localhost/api/sendEmail', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test('invalid bodies are rejected before contacting providers', async () => {
  const { post, calls } = await handler();
  for (const body of [
    null, [], {}, { ...valid, name: 42 }, { ...valid, message: ' ' },
    { ...valid, name: 'x'.repeat(101) }, { ...valid, message: 'x'.repeat(5001) },
    { ...valid, captchaToken: 'x'.repeat(2049) },
    { ...valid, email: 'x" onclick="alert(1)@example.com' },
    { ...valid, name: 'Visitor\r\nBcc: other@example.com' },
  ]) {
    assert.equal((await post(request(body))).status, 400);
  }
  assert.equal((await post(new Request('http://localhost/api/sendEmail', { method: 'POST', body: '{' }))).status, 400);
  assert.equal(calls.verify.length, 0);
  assert.equal(calls.email.length, 0);
});

test('HTML injection becomes text and the CAPTCHA token is sent intact', async () => {
  const { post, calls } = await handler();
  const result = await post(request({
    ...valid, name: '<img src=x onerror=alert(1)>',
    email: "o'connor+tag@example.com", message: '<a href="https://example.com">fake</a>\n& goodbye',
  }));
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { success: true });
  assert.equal(JSON.parse(calls.verify[0].body).response, valid.captchaToken);
  assert.equal(calls.email.length, 1);
  const html = calls.email[0].html;
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<a href="https://example.com">'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;/a&gt;<br />&amp; goodbye'));
  assert.ok(html.includes('mailto:o&#39;connor%2Btag%40example.com'));
});

test('failed CAPTCHA never sends email', async () => {
  for (const captcha of [{ success: false }, {}, { success: 'true' }]) {
    const { post, calls } = await handler({ captcha });
    assert.equal((await post(request(valid))).status, 400);
    assert.equal(calls.email.length, 0);
  }
});

test('CAPTCHA outage never sends email', async () => {
  const { post, calls } = await handler({ captchaStatus: 503 });
  assert.equal((await post(request(valid))).status, 502);
  assert.equal(calls.email.length, 0);
});

test('email provider failure is not reported as success', async () => {
  const { post } = await handler({ sendError: { message: 'provider details' } });
  const result = await post(request(valid));
  assert.equal(result.status, 502);
  const body = await result.json();
  assert.equal(body.success, undefined);
  assert.ok(!body.error.includes('provider details'));
});
