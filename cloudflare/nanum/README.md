# nanum

Temporary file sharing on a Cloudflare Worker and R2. Uploading needs a token. Anyone with the link can download.

- Links are four random words, such as `/word-word-word-word`.
- Files stop downloading after 24 hours. R2 deletes them within about a day after that.
- Files can be up to 100 MB, with 1 GB of uploads per day in total, reset at 00:00 UTC.
- An upload that is cut off stores nothing, but can still count towards the day's quota.

## Upload

Use the page at `/`, or curl. The trailing slash makes curl add the filename:

```bash
curl -T photo.jpg -H "Authorization: Bearer $NANUM_TOKEN" https://nanum.<subdomain>.workers.dev/
```

## Develop

```bash
pnpm install
cp .env.example .env
pnpm dev
```

`pnpm test` runs the tests, `pnpm check` checks formatting, lint and types, and `pnpm format` formats.

## Deploy

Once, sign in and create the bucket with a rule that deletes everything after a day:

```bash
pnpm cf auth login
pnpm cf r2 buckets create --name nanum
pnpm cf r2 buckets lifecycle replace nanum --rules '[{"id":"expire","enabled":true,"conditions":{"prefix":""},"deleteObjectsTransition":{"condition":{"type":"Age","maxAge":86400}}}]'
```

For the first deploy, generate a token. `.env.deploy` is ignored by git. Save the token in your password manager, then delete the file:

```bash
echo "UPLOAD_TOKEN=$(openssl rand -hex 32)" > .env.deploy
pnpm run deploy --secrets-file .env.deploy
```

After that, use `pnpm run deploy`. To change the token, repeat the first deploy.
