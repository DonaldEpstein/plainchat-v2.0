# PlainChat — free AI chat, no sign-up

A chat app that runs fully in the browser. It calls a public, keyless AI
gateway (Kilo Gateway) directly from the page. No account, no API key, no
server, and no payment. The gateway limits free models per visitor IP address.

Chats are saved in the browser's localStorage. Each visitor has their own list
and nothing is stored on a server.

## Run it

```sh
bun install
bun run dev        # http://localhost:3000
bun run build      # dist/ — static files, host anywhere
bun run typecheck
```

## How it works

- `POST https://ai-gateway.kilo.ai/api/v1/chat/completions` with `stream: true`
  and no `Authorization` header. The request format and streamed response are
  the OpenAI chat format.
- Only the `:free` / `-free` models are offered. Their limit is about 100–200
  requests per hour per IP address, shared across all free models. The gateway
  also rate-limits per upstream provider, so a model can return `429` while
  another still answers.
- The browser makes the call, so the limit belongs to the visitor's IP address,
  not to one shared server IP.

Limits of this setup:

- Limits are per IP address and can change without notice. Visitors behind one
  shared network share a limit, and a VPN gives a visitor a new one.
- Free routes may log prompts. The app says so under the composer.
- If the gateway is down or the limit is hit, the app shows a message and a
  "Try again" button.

## Where things are

- `src/shared/config.ts`: name, system prompt, `MODELS` (picker list),
  `DEFAULT_MODEL`, `API_URL`, context and length caps, suggestions.
- `src/app/lib/ai.ts`: calls the gateway, reads the stream, and turns HTTP
  errors into sentences a visitor can understand (`429` busy, `503` model busy,
  `404` model gone, network down).
- `src/app/lib/store.ts`: chats in localStorage, synced across tabs.
- `src/app/lib/chat.ts`: the reply in flight (survives moving from `/` to
  `/c/:id`); saves the reply when done, or the partial text when stopped.
- `src/app/pages/Chat.tsx`: thread and composer. `components/Shell.tsx`:
  sidebar, rename and delete. `components/Markdown.tsx` renders replies (no raw
  HTML, links open in a new tab).
- `src/styles.css`: design tokens and reply typography. Everything rounded is a
  squircle via `corner-shape`; true circles use the `round` class.
