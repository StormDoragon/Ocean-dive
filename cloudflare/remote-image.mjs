const decoder = new TextDecoder();

function rasterType(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const signature = new DataView(bytes.buffer);
  if (signature.getBigUint64(0) === 0x89504e470d0a1a0an) return "image/png";

  const start = decoder.decode(bytes.subarray(0, 6));
  if (start.startsWith("RIFF") && decoder.decode(bytes.subarray(8, 12)) === "WEBP") return "image/webp";
  if (start === "GIF87a" || start === "GIF89a") return "image/gif";
  const box = decoder.decode(bytes.subarray(4, 12));
  if (box === "ftypavif" || box === "ftypavis") return "image/avif";
  return null;
}

// Inspect the file signature while keeping the original stream intact for the client.
async function inspectImage(stream) {
  const [probe, image] = stream.tee();
  const reader = probe.getReader();
  const bytes = new Uint8Array(12);
  try {
    let offset = 0;
    while (offset < bytes.length) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, bytes.length - offset);
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const contentType = offset === bytes.length ? rasterType(bytes) : null;
    if (contentType) return { contentType, image };
  } finally {
    // The other branch can still be streaming the response.
    void reader.cancel().catch(() => {});
  }
  void image.cancel().catch(() => {});
  return null;
}

// The caller validates the origin against Next's configured image hosts.
export async function serveRemoteImage(source, method) {
  try {
    const upstream = await fetch(source.href, {
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
      headers: {
        "User-Agent": "TheNucleon Legacy Images/1.0 (+https://thenucleon.com)",
      },
    });
    if (!upstream.ok || !upstream.body) {
      void upstream.body?.cancel().catch(() => {});
      const status = upstream.status >= 400 ? upstream.status : 502;
      return new Response("The original image is unavailable", { status });
    }

    const result = await inspectImage(upstream.body);
    if (!result) return new Response("The source did not return a supported image", { status: 415 });
    if (method === "HEAD") void result.image.cancel().catch(() => {});
    return new Response(method === "HEAD" ? null : result.image, {
      headers: {
        "Content-Type": result.contentType,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response("The original image is unavailable", { status: 502 });
  }
}
