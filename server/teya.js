// Teya POSLink client (cloud API: the ePOS sends a payment request, the
// Teya card terminal in the store collects the card).
// Endpoints follow Teya's POSLink OpenAPI spec (https://docs.teya.com/apis/poslink/openapi.yaml).

import { randomUUID } from 'node:crypto';

const ENVS = {
  staging: { api: 'https://api.teya.xyz', token: 'https://id.teya.xyz/oauth/v2/oauth-token' },
  production: { api: 'https://api.teya.com', token: 'https://id.teya.com/oauth/v2/oauth-token' },
};

export function createTeyaClient(cfg) {
  const env = ENVS[cfg.env] ?? ENVS.staging;
  let cached = { token: null, until: 0 };

  async function token() {
    if (cached.token && Date.now() < cached.until) return cached.token;
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      scope: cfg.scopes,
    });
    const res = await fetch(env.token, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
      redirect: 'error',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.access_token) {
      throw new Error(`Teya token request failed (${res.status}): ${json.error_description ?? json.error ?? ''}`);
    }
    const life = Number(json.expires_in ?? 300);
    cached = { token: json.access_token, until: Date.now() + Math.max(0, life - 30) * 1000 };
    return cached.token;
  }

  async function call(method, path, { body, idempotent } = {}) {
    const headers = { authorization: `Bearer ${await token()}`, accept: 'application/json' };
    if (body) headers['content-type'] = 'application/json';
    if (idempotent) headers['idempotency-key'] = idempotent === true ? randomUUID() : idempotent;
    const res = await fetch(env.api + path, { method, headers, body: body && JSON.stringify(body) });
    const text = await res.text();
    const json = text ? safeJson(text) : {};
    if (!res.ok) {
      const err = new Error(`Teya ${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
      err.status = res.status;
      throw err;
    }
    return json;
  }

  // POSLink has no plain JSON GET for one payment request: the status is an
  // SSE stream whose first "full" event is a snapshot. Read up to it, close.
  async function getPayment(id) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(`${env.api}/poslink/v3/payment-requests/${encodeURIComponent(id)}`, {
        headers: { authorization: `Bearer ${await token()}`, accept: 'text/event-stream' },
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`Teya payment status -> ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const decoder = new TextDecoder();
      let buf = '';
      for await (const chunk of res.body) {
        buf += decoder.decode(chunk, { stream: true }).replace(/\r\n/g, '\n');
        let idx;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const frame = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          let event = 'message';
          const data = [];
          for (const line of frame.split('\n')) {
            if (line.startsWith('event:')) event = line.slice(6).trim();
            else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
          }
          if (event === 'full') return safeJson(data.join('\n'));
        }
      }
      throw new Error('Teya status stream ended without a snapshot');
    } finally {
      clearTimeout(timer);
      ctrl.abort();
    }
  }

  return {
    listStores: () => call('GET', '/poslink/v1/stores'),
    listTerminals: (storeId) => call('GET', `/poslink/v1/stores/${encodeURIComponent(storeId)}/terminals`),
    createPayment: (p) =>
      call('POST', '/poslink/v3/payment-requests', {
        idempotent: p.idempotencyKey ?? true,
        body: {
          store_id: p.storeId,
          terminal_id: p.terminalId,
          requested_amount: { amount: p.amountMinor, currency: p.currency },
          transaction_type: 'SALE',
          merchant_reference: p.reference.slice(0, 60),
          ...(p.eposInstanceId && { epos_instance_id: p.eposInstanceId }),
        },
      }),
    getPayment,
    cancelPayment: (id) =>
      call('PATCH', `/poslink/v2/payment-requests/${encodeURIComponent(id)}`, { body: { status: 'CANCELLED' } }),
  };
}

// Simulated terminal for trying the app without Teya credentials:
// a payment goes NEW -> IN_PROGRESS -> SUCCESSFUL over ~8 seconds.
export function createMockClient() {
  const payments = new Map();
  return {
    listStores: async () => ({ stores: [{ store_id: 'mock-store', name: 'Demo store' }] }),
    listTerminals: async () => ({
      terminals: [
        { terminal_id: 'mock-terminal-1', serial_number: 'DEMO-0001', name: 'Counter' },
        { terminal_id: 'mock-terminal-2', serial_number: 'DEMO-0002', name: 'Bar' },
      ],
    }),
    createPayment: async (p) => {
      const id = randomUUID();
      payments.set(id, { created: Date.now(), cancelled: false, amount: p.amountMinor });
      return { payment_request_id: id, status: 'NEW' };
    },
    getPayment: async (id) => {
      const p = payments.get(id);
      if (!p) throw new Error('unknown payment');
      const age = Date.now() - p.created;
      const status = p.cancelled ? 'CANCELLED' : age < 2000 ? 'NEW' : age < 8000 ? 'IN_PROGRESS' : 'SUCCESSFUL';
      return { payment_request_id: id, status };
    },
    cancelPayment: async (id) => {
      const p = payments.get(id);
      if (p) p.cancelled = true;
      return { status: 'CANCELLING' };
    },
  };
}

function safeJson(t) {
  try {
    return JSON.parse(t);
  } catch {
    return { raw: t };
  }
}
