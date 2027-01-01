# chat-to-calendar

Reads Korean chat messages and screenshots with Workers AI and returns draft events and tasks, for the [chat-to-calendar page](../../html/README.md#chat-to-calendarhtml).

- Requests need a key, so strangers cannot use up the daily free quota.
- Messages go to Gemma 4 26B on Cloudflare. The service stores and logs nothing.
- Only the origins in `PAGE_ORIGINS` in `src/index.ts` can call it from a browser.
- The instructions are in `src/prompt.ts`.

## Use

`now` is the sender's local time.

```bash
curl https://chat-to-calendar.<subdomain>.workers.dev/drafts \
  -H "Authorization: Bearer $API_TOKEN" \
  -d '{"message":"다음주 월욜 11시에 다 같이 회의해요","now":"2026-12-31T14:00"}'
```

To send screenshots, add `images`: a list with, for each screenshot, a list of its pieces from top to bottom as `data:image/jpeg;base64,…` URLs. PNG and WebP work too. The model reads small text better when a tall screenshot is cut into overlapping pieces, about as tall as they are wide. `message` is then optional.

It returns `text`, the message together with what it read in the screenshots, and `items`, each with `kind` (`event` or `task`), `title`, `date`, `end`, `time`, `endTime` and `place`. Unknown values are empty. Errors return `error` instead.

## Develop

```bash
pnpm install
cp .env.example .env
pnpm dev
```

There is no local version of Workers AI, so `pnpm dev` needs a sign-in and uses the real quota. `pnpm test` uses a fake model and needs neither. `pnpm check` checks formatting, lint and types, and `pnpm format` formats.

To try the page against it, run `python3 -m http.server 8765 --directory ../../html`, open `http://localhost:8765/chat-to-calendar.html`, and enter the address `pnpm dev` prints and the key in `.env`.

## Deploy

Once, sign in with `pnpm cf auth login`.

For the first deploy, generate a key. `.env.deploy` is ignored by git. Save the key in your password manager, then delete the file:

```bash
echo "API_TOKEN=$(openssl rand -hex 32)" > .env.deploy
pnpm run deploy --secrets-file .env.deploy
```

After that, use `pnpm run deploy`. To change the key, repeat the first deploy.
