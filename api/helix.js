const RESOURCES = {
  streams: { params: ['user_login', 'first'], ttl: 30 },
  users: { params: ['login'], ttl: 3600 },
  videos: { params: ['user_id', 'first', 'type'], ttl: 300 },
  clips: { params: ['broadcaster_id', 'first'], ttl: 300 }
};

let cached = { value: '', expires: 0 };

async function appToken() {
  if (Date.now() < cached.expires) return cached.value;
  const res = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: process.env.TWITCH_CLIENT_ID,
      client_secret: process.env.TWITCH_CLIENT_SECRET,
      grant_type: 'client_credentials'
    })
  });
  if (!res.ok) throw new Error(`token ${res.status}`);
  const data = await res.json();
  cached = { value: data.access_token, expires: Date.now() + (data.expires_in - 300) * 1000 };
  return cached.value;
}

const reply = (status, body, ttl) => new Response(body, {
  status,
  headers: {
    'Content-Type': 'application/json',
    'Cache-Control': ttl ? `public, max-age=0, s-maxage=${ttl}` : 'no-store',
    'Netlify-Vary': 'query'
  }
});

export async function GET(request) {
  const input = new URL(request.url).searchParams;
  const name = input.get('r');
  if (!Object.hasOwn(RESOURCES, name)) return reply(400, '{"error":"recurso inválido"}');
  const { params, ttl } = RESOURCES[name];
  const query = new URLSearchParams([...input].filter(([key]) => params.includes(key)));
  if (!query.size || query.size > 101) return reply(400, '{"error":"parâmetros inválidos"}');
  const call = async () => fetch(`https://api.twitch.tv/helix/${name}?${query}`, {
    headers: { 'Client-Id': process.env.TWITCH_CLIENT_ID, Authorization: `Bearer ${await appToken()}` }
  });
  try {
    let res = await call();
    if (res.status === 401) {
      cached.expires = 0;
      res = await call();
    }
    return reply(res.status, await res.text(), res.ok ? ttl : 0);
  } catch (error) {
    console.error(error);
    return reply(502, '{"error":"falha ao consultar a Twitch"}');
  }
}
