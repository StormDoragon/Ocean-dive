# The Nucleon on Cloudflare Workers

This branch builds the `thenucleon-staging` Worker. It serves the existing Next.js routes on the account's `workers.dev` hostname. The staging responses use `X-Robots-Tag: noindex, nofollow` and the site continues to emit `https://thenucleon.com` for canonical URLs and sitemap entries.

## Build and verify locally

Use Node.js 22. Install from the lockfile and build the same artifact that GitHub Actions deploys.

```sh
npm ci
npm run build:cloudflare
npm run preview:cloudflare
```

The build runs the repository's catalog validator and image preparation. Check `/sitemap.xml`, `/robots.txt`, discovery detail pages, the globe and map, the mobile menu, and both methods of `/api/ask` before proceeding. Staging uses the built-in query engine and guest saves with an empty environment.

## Deploy from GitHub Actions

The workflow in `.github/workflows/cloudflare-staging.yml` runs on pushes to `cloudflare/nucleon-staging`. It builds the site, validates the Worker package, and checks all sitemap URLs in the local Workers runtime before publishing. It skips publication if the branch has moved to a newer commit.

| Setting | Value |
| --- | --- |
| Worker name | `thenucleon-staging` |
| Branch | `cloudflare/nucleon-staging` |
| GitHub environment | `cloudflare-staging`, restricted to the migration branch |
| Build command | `npm run build:cloudflare` |
| Deploy command | `npm run deploy:cloudflare` |
| GitHub environment variable | `CLOUDFLARE_ACCOUNT_ID` |
| GitHub environment secret | `CLOUDFLARE_API_TOKEN`, Editor for the existing staging Worker only |
| Hostname | `thenucleon-staging.tquantity-com.workers.dev` |

The deploy step receives the credential after the checks pass. Use the GitHub workflow run and the Cloudflare Worker deployment history to verify the deployed commit.

## Storage and image delivery

Workers Static Assets holds the public files and the read-only OpenNext prerender cache. The asset ignore file excludes build-time fetch responses, which can exceed Workers' 25 MiB per-file limit. The rendered pages and social cards stay in the package. Local covers and their WebP variants are served as static assets. Remote images use their original URLs in the Cloudflare build, and legacy `/_next/image` links redirect to permitted originals. Vercel Analytics still runs on regular Next.js builds and is disabled in this build.

Revisit R2 if static asset limits become a constraint, large media needs a separate publishing lifecycle, or the site adds runtime cache writes. Workers Paid, R2, and Cloudflare Images are separate billing decisions.

Production deployment requires its own Worker configuration, an indexable response policy, the existing `www` to apex redirect, verified SEO and feature parity, and explicit approval before any DNS changes. Check that the Vercel deployment can serve traffic before relying on it for rollback.
