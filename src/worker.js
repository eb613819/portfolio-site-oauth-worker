export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    
    const allowedOrigins = ['https://evanbrooks.me', 'http://localhost:4200'];
    const origin = request.headers.get('Origin') || '';
    const corsOrigin = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': corsOrigin,
          'Access-Control-Allow-Methods': 'POST',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    if (url.pathname === '/oauth/token' && request.method === 'POST') {
      const { code, redirect_uri } = await request.json();

      if (!code) {
        return json({ error: 'Missing code' }, 400, corsOrigin);
      }

      const response = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri,
        }),
      });

      const data = await response.json();

      if (data.error) {
        return json({ error: data.error_description }, 400, corsOrigin);
      }

      return json({ access_token: data.access_token }, 200, corsOrigin);
    }

    return json({ error: 'Not found' }, 404, corsOrigin);
  },
};

function json(data, status = 200, origin = '*') {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin,
    },
  });
}
