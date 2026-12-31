const upstreamBase = 'https://uapis.cn/api/v1/translate/text';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async (request) => {
  if (request.method !== 'POST') {
    return json({ code: 'METHOD_NOT_ALLOWED', message: '仅支持 POST 请求' }, 405);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ code: 'INVALID_ARGUMENT', message: '请求体必须是 JSON' }, 400);
  }

  const text = typeof payload?.text === 'string' ? payload.text : '';
  const toLang = typeof payload?.to_lang === 'string' && payload.to_lang
    ? payload.to_lang
    : (new URL(request.url).searchParams.get('to_lang') || '');

  if (!text.trim() || !toLang) {
    return json({ code: 'INVALID_ARGUMENT', message: '请填写要翻译的文本和目标语言' }, 400);
  }
  if (text.length > 3000) {
    return json({ code: 'INVALID_ARGUMENT', message: '文本最多 3000 个字符' }, 400);
  }

  const upstream = new URL(upstreamBase);
  upstream.searchParams.set('to_lang', toLang);

  try {
    const response = await fetch(upstream, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text, to_lang: toLang }),
    });
    return new Response(await response.text(), {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return json({ code: 'UPSTREAM_ERROR', message: '翻译服务暂时不可用，请稍后重试' }, 502);
  }
};
