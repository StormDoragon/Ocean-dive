# The Nucleon on Cloudflare Workers

This branch builds the `thenucleon-staging` Worker. It serves the existing Next.js routes on the account's `workers.dev` hostname. The staging responses use `X-Robots-Tag: noindex, nofollow` and the site continues to emit `https://thenucleon.com` for canonical URLs and sitemap entries.

## Build and verify locally

Use Node.js 22. Install from the lockfile and build the same artifact that Workers Builds deploys.

```sh
npm ci
npm run build:cloudflare
npm run preview:cloudflare
```

The build runs the repository's catalog validator and image preparation. Check `/sitemap.xml`, `/robots.txt`, discovery detail pages, the globe and map, the mobile menu, and both methods of `/api/ask` before proceeding. Staging uses the built-in query engine and guest saves with an empty environment.

## Connect GitHub in Workers Builds

Use the Cloudflare account that will host staging. Set up the Workers & Pages GitHub app for `StormDoragon/Ocean-dive` and use these settings on the dedicated staging Worker.

| Setting | Value |
| --- | --- |
| Worker name | `thenucleon-staging` |
| Root directory | Repository root |
| Branch | `cloudflare/nucleon-staging` |
| Preview builds for other branches | Disabled |
| Build command | `npm run build:cloudflare` |
| Deploy command | `npm run deploy:cloudflare` |
| Build variable | `NODE_VERSION=22` |
| Hostname | Account's `workers.dev` subdomain |

Select the migration branch in the Git setup before deploying. In the staging Worker's branch settings, Cloudflare calls the branch that deploys to its primary hostname the production branch. Use the Worker deployment history and the GitHub check to verify the deployed commit.

## Storage and image delivery

Workers Static Assets holds the public files and the read-only OpenNext prerender cache. The asset ignore file excludes build-time fetch responses, which can exceed Workers' 25 MiB per-file limit. The rendered pages and social cards stay in the package. Local covers and their WebP variants are served as static assets. Remote images use their original URLs in the Cloudflare build, and legacy `/_next/image` links redirect to permitted originals. Vercel Analytics still runs on regular Next.js builds and is disabled in this build.

Revisit R2 if static asset limits become a constraint, large media needs a separate publishing lifecycle, or the site adds runtime cache writes. Workers Paid, R2, and Cloudflare Images are separate billing decisions.

Production deployment requires its own Worker configuration, an indexable response policy, the existing `www` to apex redirect, verified SEO and feature parity, and explicit approval before any DNS changes. Check that the Vercel deployment can serve traffic before relying on it for rollback.
