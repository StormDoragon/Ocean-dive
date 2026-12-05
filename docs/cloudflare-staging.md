# The Nucleon on Cloudflare Workers

The `thenucleon-staging` Worker serves the existing Next.js routes on the account's `workers.dev` hostname. Staging responses use `X-Robots-Tag: noindex, nofollow`, and both builds emit `https://thenucleon.com` for canonical URLs and sitemap entries.

## Build and verify locally

Use Node.js 22. Install from the lockfile and build the same artifact that GitHub Actions deploys.

```sh
npm ci
npm run build:cloudflare
npm run preview:cloudflare
```

The build runs the repository's catalog validator and image preparation. Check `/sitemap.xml`, `/robots.txt`, discovery detail pages, the globe and map, the mobile menu, and both methods of `/api/ask` before proceeding. Staging uses the built-in query engine and guest saves with an empty environment.

## Deploy from GitHub Actions

The workflow in `.github/workflows/cloudflare.yml` runs on pushes to `cloudflare/nucleon-staging` and `cloudflare/nucleon-production`. It builds the site, validates the Worker package, and checks all sitemap URLs in the local Workers runtime before publishing. It skips publication if the branch has moved to a newer commit.

| Setting | Staging | Production |
| --- | --- | --- |
| Worker | `thenucleon-staging` | `thenucleon-production` |
| Branch | `cloudflare/nucleon-staging` | `cloudflare/nucleon-production` |
| GitHub environment | `cloudflare-staging` | `cloudflare-production` |
| Wrangler configuration | `wrangler.jsonc` | `wrangler.production.jsonc` |
| Public URL | `thenucleon-staging.tquantity-com.workers.dev` | `thenucleon.com` |

Restrict each GitHub environment to its matching branch. Both environments require the `CLOUDFLARE_ACCOUNT_ID` variable and a `CLOUDFLARE_API_TOKEN` secret with Editor access to the corresponding Worker. The workflow passes the credential to Wrangler only at deploy time. Use the run and the Cloudflare deployment history to verify the deployed commit.

## Storage and image delivery

Workers Static Assets holds the public files and the read-only OpenNext prerender cache. The asset ignore file excludes build-time fetch responses, which can exceed Workers' 25 MiB per-file limit. The rendered pages and social cards stay in the package. Local covers and their WebP variants are served as static assets. Pages use original URLs for remote covers. Legacy `/_next/image` links redirect to local assets or serve a validated image from a permitted external origin. Vercel Analytics still runs on regular Next.js builds and is disabled in this build.

Revisit R2 if static asset limits become a constraint, large media needs a separate publishing lifecycle, or the site adds runtime cache writes. Workers Paid, R2, and Cloudflare Images are separate billing decisions.

The production build sets `NUCLEON_DEPLOYMENT=production` to omit staging's indexing header. Its Worker serves the apex custom domain, with `workers.dev` and preview hostnames disabled. Cloudflare's zone owns the `www` 308 redirect, including path and query string. Verify both hosts, robots, canonicals, and legacy local and remote `/_next/image` links after cutover. Check that Vercel can serve traffic before relying on it for rollback.
