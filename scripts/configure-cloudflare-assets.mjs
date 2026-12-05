import { copyFile, readFile, writeFile } from "node:fs/promises";

const headers = await readFile(new URL("../cloudflare/_headers", import.meta.url), "utf8");
const assetHeaders = process.env.NUCLEON_DEPLOYMENT === "production"
  ? headers.replace(/^  X-Robots-Tag: noindex, nofollow\r?\n/m, "")
  : headers;

await writeFile(new URL("../.open-next/assets/_headers", import.meta.url), assetHeaders);
await copyFile(
  new URL("../cloudflare/.assetsignore", import.meta.url),
  new URL("../.open-next/assets/.assetsignore", import.meta.url),
);
