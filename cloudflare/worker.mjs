import openNext from "../.open-next/worker.js";
import nextConfig from "../next.config.mjs";
import { serveRemoteImage } from "./remote-image.mjs";

const remoteImageHosts = new Set(nextConfig.images.remotePatterns.map(({ hostname }) => hostname));

function legacyImageResponse(request, url) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const source = url.searchParams.get("url");
  if (!source || source.startsWith("//") || source.includes("\\")) {
    return new Response("Invalid image source", { status: 400 });
  }

  let image;
  try {
    image = new URL(source, url.origin);
  } catch {
    return new Response("Invalid image source", { status: 400 });
  }

  const local = source.startsWith("/") &&
    image.origin === url.origin && image.pathname.startsWith("/images/");
  const remote = image.protocol === "https:" && !image.username && !image.password &&
    !image.port && remoteImageHosts.has(image.hostname);
  if (!local && !remote) {
    return new Response("Invalid image source", { status: 400 });
  }
  if (remote) return serveRemoteImage(image, request.method);

  return new Response(null, {
    status: 307,
    headers: { Location: image.href, "Cache-Control": "public, max-age=3600" },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const upstream = url.pathname === "/_next/image"
      ? await legacyImageResponse(request, url)
      : await openNext.fetch(request, env, ctx);
    if (env.NUCLEON_DEPLOYMENT === "production") return upstream;

    const response = new Response(upstream.body, upstream);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  },
};
