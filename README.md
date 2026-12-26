<h1 align="center">PlainChat</h1>

<p align="center">
  <strong>Free AI chat with no account, no API key and no backend.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/CSS-663399?style=for-the-badge&logo=css&logoColor=white" alt="CSS">
  <img src="https://img.shields.io/badge/HTML-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
</p>

PlainChat is a browser-only chat app. The page calls free models on the public [Kilo Gateway](https://kilo.ai/docs/gateway) directly, and the build output is just static files.

> **Before you type anything private:** messages and attachments are sent to third-party model providers, which may log them or use them for training. See [Privacy](#privacy).

## Features

- Streaming replies, with stop, regenerate and retry
- A choice of free models
- Image and text-file attachments
- Markdown replies, including GitHub-flavoured tables and lists
- Chat history saved in your browser and synced across tabs, with rename and delete
- Plain-language error messages for rate limits and busy or missing models

## Quick start

You need [Bun](https://bun.sh), or a recent Node.js with npm.

```sh
git clone https://github.com/DonaldEpstein/plainchat-v2.0.git
cd plainchat-v2.0
bun install          # or: npm install
bun run dev          # http://localhost:3000
```

No `.env` file or API key is needed.

| Command | What it does |
| --- | --- |
| `bun run dev` | Start the development server |
| `bun run build` | Build static files into `dist/` |
| `bun run preview` | Serve the production build locally |
| `bun run typecheck` | Check types without building |

## Models

| Model | Best for |
| --- | --- |
| Solar Mini 4.5 (default) | Quick everyday questions |
| Particle 1 | Messages with images |
| Nemotron 3.5 Lightning | Harder reasoning, a little slower |
| Flint 1.1 | General chat |
| Beam 1.0 Contributor | Very long documents and chats |

Free models come and go. To see what the gateway currently offers, open <https://ai-gateway.kilo.ai/api/v1/models>, then edit `MODELS` in `src/shared/config.ts`.

## Limits

| Limit | Value |
| --- | --- |
| Gateway requests on free models | [200 per hour per IP address](https://kilo.ai/docs/gateway/usage-and-billing) |
| History sent with each request | Last 20 messages |
| Maximum reply length | 4,096 tokens |
| Attachments per message | 4 |
| Images | Resized to at most 1024 px on the longest side |
| Text files | First 20,000 characters |

- People on the same network share one rate limit.
- Individual models can be busy even when you are under the limit. Try another one.
- PDF and Word files are not supported.
- A chat with a recent image needs a model that can read images.
- Browser storage is limited, and images fill it quickly. Once it is full, new changes are not saved and are lost on reload.

## Privacy

- **Stored:** chats and attachments stay in your browser's `localStorage`. PlainChat has no server or database. Anyone using the same browser profile can read them.
- **Sent:** each request includes your recent messages and their attachments. It goes to Kilo Gateway and on to the model's provider.
- **Training and logging:** Beam 1.0 Contributor is offered on [terms that let Reflection use prompts and replies](https://vercel.com/ai-gateway/models/beam-contributor) to improve its models. NVIDIA's free endpoints are [for trial use only](https://kilo.ai/docs/gateway/models-and-providers).

Do not send passwords, keys, `.env` files, or personal or confidential information.

## Deploying

```sh
bun run build
```

Upload `dist/` to a static host, with two things to check:

1. **Route fallback.** The app uses browser routing, so configure the host to serve `index.html` for unknown paths. Without this, reloading a `/c/:id` URL returns a 404.
2. **Site root.** The default config expects to be served from `/`. To host under a subpath, set Vite's `base` and the router's `basename`.

## Customising

Most settings are in `src/shared/config.ts`: the app name, system prompt, models, limits and starter suggestions.

The storage key (`plainchat.chats.v1`) is set separately in `src/app/lib/store.ts`.

## Project layout

```text
src/
├── shared/config.ts          Name, prompt, models, limits
├── app/
│   ├── lib/ai.ts             Gateway requests, streaming, errors
│   ├── lib/attachments.ts    Image resizing and text-file reading
│   ├── lib/chat.ts           The reply in progress
│   ├── lib/store.ts          Chat history in localStorage
│   ├── pages/Chat.tsx        Conversation view
│   └── components/           Sidebar, composer, Markdown, model picker
└── styles.css                Design tokens and typography
```

## Built with

React, TypeScript, Vite, Tailwind CSS, React Router, Motion and react-markdown.

## License

[MIT](LICENSE) © 2026 Wesley Wong
