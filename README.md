# Portfolio OAuth Worker

A Cloudflare Worker that handles the GitHub OAuth token exchange for my [portfolio site](https://github.com/eb613819/portfolio-site) data editor.

## Why This Exists

My portfolio site is a static Angular app hosted on GitHub Pages. The editor at `evanbrooks.me/editor` allows authenticated management of project data stored in a separate GitHub repository.

GitHub OAuth requires a **client secret** to exchange an authorization code for an access token. Client secrets cannot be stored in frontend code — any value in a static site's source is publicly readable. This Worker acts as a secure middleman: it holds the client secret in Cloudflare's encrypted environment variables and performs the token exchange server-side, returning only the access token to the browser.

## How OAuth Works

GitHub's OAuth flow involves verifying two things simultaneously:

1. **Who you are** — proven by logging into GitHub in the browser
2. **What app you are using** — proven by the client secret, which only the registered app possesses

The full flow:
```
1. Browser → GitHub       Redirect to GitHub authorize URL with client_id
2. GitHub  → Browser      Redirect back to /editor?code=abc123 after user approves
3. Browser → Worker       POST /oauth/token with the one-time code and redirect_uri
4. Worker  → GitHub       Exchange code + client_id + client_secret for access token
5. GitHub  → Worker       Return access token
6. Worker  → Browser      Return access token (client_secret never leaves the Worker)
7. Browser → GitHub API   Use access token for all subsequent requests
```

The `redirect_uri` must match exactly at every step — this is GitHub's way of verifying the same app that initiated the flow is the one completing it.

## Endpoint

### `POST /oauth/token`

Exchanges a GitHub OAuth authorization code for an access token.

**Request body:**
```json
{
  "code": "the one-time code from GitHub",
  "redirect_uri": "https://evanbrooks.me/editor"
}
```

**Response:**
```json
{
  "access_token": "gho_xxxxxxxxxxxx"
}
```

**Error response:**
```json
{
  "error": "description of what went wrong"
}
```

## Setup

### 1. Create a GitHub OAuth App

1. Go to GitHub → Settings → Developer Settings → OAuth Apps → New OAuth App
2. Fill in:
   - **Application name:** Portfolio Editor
   - **Homepage URL:** `https://evanbrooks.me`
   - **Authorization callback URL:** `https://evanbrooks.me/editor`
3. Click Register Application
4. Generate a client secret
5. Save both the **Client ID** and **Client Secret**

### 2. Create a Cloudflare Account and Worker

1. Sign up at [cloudflare.com](https://cloudflare.com) — the free tier is sufficient
2. Go to **Workers & Pages** → **Create** → **Create Worker**
3. Name it `portfolio-oauth`
4. Deploy the default worker, then replace the code with `src/worker.js`

### 3. Add Environment Variables

In the Cloudflare dashboard go to the Worker → **Settings** → **Variables** and add:

| Variable | Value |
|---|---|
| `GITHUB_CLIENT_ID` | Your OAuth app's client ID |
| `GITHUB_CLIENT_SECRET` | Your OAuth app's client secret |

These are encrypted at rest and never appear in your source code.

### 4. Deploy

Either paste the Worker code directly into the Cloudflare dashboard editor and click Deploy, or use the Wrangler CLI:
```bash
npm install -g wrangler
wrangler login
wrangler deploy
```

Note: if deploying via CLI, environment variables still need to be set in the dashboard or via `wrangler secret put`:
```bash
wrangler secret put GITHUB_CLIENT_ID
wrangler secret put GITHUB_CLIENT_SECRET
```

## CORS

The Worker restricts `Access-Control-Allow-Origin` to a list of allowed origins:
```javascript
const allowedOrigins = ['https://evanbrooks.me', 'http://localhost:4200'];
```

Requests from any other origin will cause the browser to block the response.

## Security Notes

- The client secret never appears in this repository or in any response to the browser
- The Worker only accepts `POST` requests to `/oauth/token` — all other paths return 404
- The one-time authorization code expires within minutes and can only be used once
- The resulting access token is stored in `sessionStorage` in the browser — it is cleared when the tab is closed and never persisted to disk

## Related Repositories

- [portfolio-site](https://github.com/eb613819/portfolio-site) — the Angular portfolio site and editor
- [portfolio-site-data](https://github.com/eb613819/portfolio-site-data) — the data repository managed by the editor
