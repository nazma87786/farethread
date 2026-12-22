import { timingSafeEqual } from 'node:crypto';
import { createRequire } from 'node:module';
import { source, inspect, fields } from '../model.js';

const require = createRequire(import.meta.url);
let used = false;

function checkSocket(url, WebSocket) {
  return new Promise((resolve) => {
    const socket = new WebSocket(url, {
      handshakeTimeout: 7000,
      followRedirects: false,
    });
    socket.on('error', (error) => {
      const code = String(error.code || '');
      resolve(/^[A-Z_0-9]{2,40}$/.test(code) ? code : 'handshake failed');
    });
    socket.once('unexpected-response', (_, response) => {
      resolve('HTTP ' + response.statusCode);
      response.destroy();
      socket.terminate();
    });
    socket.once('open', () => {
      resolve('open');
      socket.close();
    });
    socket.once('close', (code) => resolve('closed ' + code));
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const {
    PRIMUS_APP_ID: appId,
    PRIMUS_APP_SECRET: secret,
    PROOF_TEST_TOKEN: token,
  } = process.env;
  const provided = Buffer.from(req.headers.authorization || '');
  const expected = Buffer.from('Bearer ' + token);
  if (
    req.method !== 'POST' ||
    !appId ||
    !secret ||
    !token ||
    token.length < 32 ||
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return res.status(404).end();
  }
  let url;
  const id = req.body?.id;
  try {
    url = source(id);
  } catch {
    return res.status(400).end();
  }
  const request = { url, method: 'GET', header: {}, body: '' };
  const resolves = fields.map((keyName) => ({
    keyName,
    parsePath: '$.' + keyName,
  }));
  if (used) return res.status(409).end();
  used = true;
  const checks = {
    region: process.env.VERCEL_REGION || 'local',
    node: process.version,
    attempted: false,
  };
  let stage = 'load';
  let sdk;
  try {
    const { PrimusCoreTLS } = require('@primuslabs/zktls-core-sdk');
    const WebSocket = require('ws');
    stage = 'initialization';
    sdk = new PrimusCoreTLS();
    const init = JSON.parse(await sdk.init(appId, secret, 'wasm'));
    checks.init = String(init.retcode);
    if (checks.init !== '0') throw Error();
    stage = 'connectivity';
    const { proxyUrl, primusProxyUrl } = sdk.algoUrls;
    [checks.proxy, checks.attestor] = await Promise.all([
      checkSocket(proxyUrl, WebSocket),
      checkSocket(primusProxyUrl, WebSocket),
    ]);
    if (checks.proxy !== 'open' || checks.attestor !== 'open') throw Error();
    stage = 'historical observation';
    const observation = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    const record = await observation.json();
    if (
      !observation.ok ||
      [record.base, record.quote, record.date].join('/') !== id ||
      !(record.rate > 0)
    )
      throw Error();
    stage = 'free quota';
    const quotaURL = new URL('https://api.padolabs.org/public/app/quote');
    quotaURL.searchParams.set('appId', appId);
    const response = await fetch(quotaURL, {
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    const quota = await response.json();
    if (
      !response.ok ||
      quota.rc !== 0 ||
      quota.result?.expiryTime ||
      !(Number(quota.result?.remainingQuota) > 0)
    )
      throw Error();
    checks.free = true;
    stage = 'signing';
    const params = sdk.generateRequestParams(request, resolves);
    params.setAttMode({ algorithmType: 'proxytls' });
    const signed = await sdk.sign(params.toJsonString());
    stage = 'attestation';
    checks.attempted = true;
    const attestation = await sdk.startAttestation(signed, { timeout: 110000 });
    stage = 'signature';
    if (sdk.verifyAttestation(attestation) !== true) throw Error();
    checks.signature = true;
    stage = 'quote';
    const data = JSON.parse(attestation.data);
    inspect(id, attestation, (a) => sdk.verifyAttestation(a));
    stage = 'tamper check';
    const altered = { ...data, rate: String(Number(data.rate) + 0.01) };
    if (
      sdk.verifyAttestation({
        ...attestation,
        data: JSON.stringify(altered),
      }) !== false
    )
      throw Error();
    checks.tamperRejected = true;
    return res.status(200).json({ attestation, checks });
  } catch (error) {
    const code = String(error?.code ?? '');
    if (
      /^(-?\d{4,8}(:\d+)?|MODULE_NOT_FOUND|ENOENT|ERR_REQUIRE_ESM)$/.test(code)
    )
      checks.code = code;
    return res.status(502).json({ stage, checks });
  } finally {
    if (sdk) await sdk.close().catch(() => {});
  }
}
