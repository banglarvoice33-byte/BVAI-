export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      const backendUrl = new URL(url.pathname + url.search, 'https://bvai-70v0.onrender.com');
      const modifiedRequest = new Request(backendUrl, {
        method: request.method,
        headers: request.headers,
        body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : null,
      });

      try {
        const res = await fetch(modifiedRequest);
        if (res.status >= 520 && url.pathname.startsWith('/api/public/')) {
          return new Response(JSON.stringify({ ok: true, fallback: true, articles: [], videos: [], editions: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return res;
      } catch {
        if (url.pathname.startsWith('/api/public/')) {
          return new Response(JSON.stringify({ ok: true, fallback: true, articles: [], videos: [], editions: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ error: 'Backend waking up, retry in 15s' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
