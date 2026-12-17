export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    
    // সব /api/ রিকোয়েস্ট Render ব্যাকএন্ড সার্ভারে পাঠানো হবে
    if (url.pathname.startsWith('/api/')) {
      const backendUrl = new URL(url.pathname + url.search, 'https://bvai-70v0.onrender.com');
      const modifiedRequest = new Request(backendUrl, {
        method: request.method,
        headers: request.headers,
        body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : null,
      });
      return fetch(modifiedRequest);
    }

    // বাকি সব মেনু ও ফ্রন্টএন্ড রাউট SPA হিসেবে লোড হবে
    return env.ASSETS.fetch(request);
  }
};
