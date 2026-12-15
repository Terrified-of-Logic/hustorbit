// 本地 OpenAI 兼容模型桩：只充当真实 Go 后端的模型上游。
// 普通提问返回分片 SSE；包含「触发失败」的提问前两次返回 503（后端会自动重试一次），
// 第 3 次（用户在界面点「重试上一条」）成功，用来验证失败提示与可恢复。
import http from 'node:http';

const port = Number(process.env.E2E_STUB_MODEL_PORT || 18090);
const requests = [];
const failures = new Map();

function log(...args) {
  console.log(new Date().toISOString(), ...args);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 8 * 1024 * 1024) {
        reject(new Error('request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

function lastUserMessage(body) {
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index]?.role === 'user') return String(messages[index].content ?? '');
  }
  return '';
}

function systemPrompt(body) {
  const first = Array.isArray(body?.messages) ? body.messages[0] : undefined;
  return first?.role === 'system' && typeof first.content === 'string' ? first.content : '';
}

function isTitleRequest(body) {
  return systemPrompt(body).includes('标题生成器');
}

function isProfileExtractionRequest(body) {
  return systemPrompt(body).includes('画像整理助手');
}

function answerFor(question, retrySuccess) {
  if (retrySuccess) return `重试成功：本地模型桩已返回流式回答。你刚才的问题是「${question}」。`;
  return `已收到你的问题「${question}」。这是本地模型桩返回的流式回答，请求经过了 Go 后端。`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function streamAnswer(res, content) {
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  });
  res.on('error', () => {});
  let closed = false;
  res.on('close', () => { closed = true; });
  const chars = Array.from(content);
  const pieces = [];
  for (let index = 0; index < chars.length; index += 6) pieces.push(chars.slice(index, index + 6).join(''));
  for (let index = 0; index < pieces.length; index += 1) {
    if (closed) return;
    const delta = index === 0 ? { role: 'assistant', content: pieces[index] } : { content: pieces[index] };
    res.write(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`);
    await sleep(25);
    if (closed) return;
  }
  res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`);
  res.write('data: [DONE]\n\n');
  res.end();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (req.method === 'GET' && url.pathname === '/healthz') {
    sendJson(res, 200, { status: 'ok' });
    return;
  }
  if (req.method === 'GET' && url.pathname === '/__state') {
    sendJson(res, 200, { requests, failures: Object.fromEntries(failures) });
    return;
  }
  if (req.method !== 'POST' || url.pathname !== '/v1/chat/completions') {
    sendJson(res, 404, { error: { message: 'not found' } });
    return;
  }
  let body;
  try {
    body = await readJson(req);
  } catch {
    sendJson(res, 400, { error: { message: 'invalid JSON body' } });
    return;
  }
  if (isTitleRequest(body)) {
    requests.push({ kind: 'title', outcome: 'ok' });
    sendJson(res, 200, { choices: [{ message: { role: 'assistant', content: '课程与加权咨询' } }] });
    return;
  }
  // 后端在每轮成功问答后会异步做画像抽取（JSON 模式）；这里返回合法的空结果，避免干扰断言与日志。
  if (isProfileExtractionRequest(body)) {
    requests.push({ kind: 'profile-extract', outcome: 'ok' });
    sendJson(res, 200, {
      choices: [{ message: { role: 'assistant', content: JSON.stringify({ candidates: [], clarifications: [] }) } }],
    });
    return;
  }
  const question = lastUserMessage(body);
  const stream = body?.stream === true;
  const entry = { kind: stream ? 'chat-stream' : 'chat-json', stream, question, outcome: 'pending' };
  requests.push(entry);
  if (!stream) {
    entry.outcome = 'ok';
    sendJson(res, 200, { choices: [{ message: { role: 'assistant', content: answerFor(question, false) } }] });
    return;
  }
  if (question.includes('触发失败')) {
    const count = failures.get(question) ?? 0;
    if (count < 2) {
      failures.set(question, count + 1);
      entry.outcome = `failed-${count + 1}`;
      log('chat request failed on purpose', { attempt: count + 1 });
      sendJson(res, 503, { error: { message: 'stub model temporarily unavailable' } });
      return;
    }
    entry.outcome = 'ok-after-retry';
    await streamAnswer(res, answerFor(question, true));
    return;
  }
  entry.outcome = 'ok';
  await streamAnswer(res, answerFor(question, false));
});

server.on('clientError', (_error, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});
server.listen(port, '127.0.0.1', () => log(`stub model listening on http://127.0.0.1:${port}`));
server.on('error', (error) => {
  console.error('stub model failed', error);
  process.exit(1);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
process.on('unhandledRejection', (error) => {
  console.error('stub model unhandled rejection', error);
  process.exit(1);
});
