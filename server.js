// Settings come from environment variables, so your private link is never in the page or the code.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { MAIN_LINK = '', GENERATE_BODY = '', PORT = 3000 } = process.env;
const cleanMainLink = MAIN_LINK.trim();
if (!cleanMainLink) {
  throw new Error('Set MAIN_LINK');
}

const baseUrl = cleanMainLink.replace(/\/+$/, '');
const origin = new URL(baseUrl).origin;
const indexHtmlPath = path.join(__dirname, 'index.html');

let lastPost = null;

function send(res, statusCode, data, contentType = 'application/json') {
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  });
  const body = contentType === 'application/json' ? JSON.stringify(data) : data;
  res.end(body);
}

function getGenerateBody() {
  const trimmed = GENERATE_BODY.trim();
  if (!trimmed.startsWith('[')) {
    return GENERATE_BODY;
  }
  const payloads = JSON.parse(trimmed);
  const chosen = payloads[crypto.randomInt(payloads.length)];
  return JSON.stringify(chosen);
}

async function handleGenerate(res) {
  const body = getGenerateBody();
  const headers = { Origin: origin };
  if (body) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${baseUrl}/generer`, {
    method: 'POST',
    headers,
    body: body || undefined,
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    const raw = await response.text();
    const cleanDetail = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
    console.log('generer failed', response.status, cleanDetail);
    const msg = cleanDetail
      ? `The main site refused (${response.status}): ${cleanDetail}`
      : `The main site refused (${response.status}).`;
    return send(res, 502, { error: msg });
  }

  const { post } = await response.json();
  lastPost = {
    id: post.id,
    description: post.description,
    son: post.son,
    slides: post.slides,
  };

  return send(res, 200, { post: lastPost });
}

async function handleMarkPosted(res, postId) {
  const response = await fetch(`${baseUrl}/posts/${postId}/poste`, {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ poste: true }),
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    const raw = await response.text();
    const cleanDetail = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
    console.log('poste failed', response.status, cleanDetail);
    const msg = cleanDetail
      ? `The main site refused (${response.status}): ${cleanDetail}`
      : `The main site refused (${response.status}).`;
    return send(res, 502, { error: msg });
  }

  return send(res, 200, { ok: true });
}

async function handleImageProxy(res, postId, slideNumber) {
  const response = await fetch(`${baseUrl}/media/${postId}/slide-${slideNumber}.jpg`, {
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    return send(res, 502, { error: 'Image not available.' });
  }

  const imageBuffer = Buffer.from(await response.arrayBuffer());
  return send(res, 200, imageBuffer, 'image/jpeg');
}

const server = http.createServer(async (req, res) => {
  try {
    const reqPath = req.url.split('?')[0];

    if (reqPath === '/') {
      const html = fs.readFileSync(indexHtmlPath);
      return send(res, 200, html, 'text/html; charset=utf-8');
    }

    if (reqPath === '/favicon.ico') {
      res.writeHead(204);
      return res.end();
    }

    if (reqPath === '/api/last') {
      return send(res, 200, { post: lastPost });
    }

    if (reqPath === '/api/generate' && req.method === 'POST') {
      return await handleGenerate(res);
    }

    const postedMatch = reqPath.match(/^\/api\/posted\/([\w.-]+)$/);
    if (postedMatch && req.method === 'POST' && !postedMatch[1].includes('..')) {
      return await handleMarkPosted(res, postedMatch[1]);
    }

    const imageMatch = reqPath.match(/^\/api\/image\/([\w.-]+)\/(\d{1,2})$/);
    if (imageMatch && !imageMatch[1].includes('..')) {
      return await handleImageProxy(res, imageMatch[1], imageMatch[2]);
    }

    return send(res, 404, { error: 'Not found.' });
  } catch (err) {
    console.log(err.name);
    return send(res, 500, { error: 'Something went wrong. Try again.' });
  }
});

server.listen(PORT);
