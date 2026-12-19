'use strict';
const { step } = require('../../lib/engine');

exports.handler = async (event) => {
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store' };
  if (event.httpMethod === 'GET') {
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, service: 'nextstep', model: require('../../lib/engine').MODEL }) };
  }
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'method_not_allowed' }) };
  try {
    const body = JSON.parse(event.body || '{}');
    const out = await step(body);
    return { statusCode: 200, headers, body: JSON.stringify(out) };
  } catch (e) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: String((e && e.message) || e) }) };
  }
};
