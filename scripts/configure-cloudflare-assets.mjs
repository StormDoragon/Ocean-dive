import { copyFile } from "node:fs/promises";

for (const name of ["_headers", ".assetsignore"]) {
  await copyFile(
    new URL(`../cloudflare/${name}`, import.meta.url),
    new URL(`../.open-next/assets/${name}`, import.meta.url),
  );
}
