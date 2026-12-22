import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const dir = ".next/server/app/discoveries";
const pages = (await readdir(dir)).filter((file) => file.endsWith(".rsc"));
assert.ok(pages.length, "Expected prerendered discovery pages after next build");

// A React Flight element is ["$", type, key, props, ...]. Real image paths
// belong in src props, never in keys that can look like URLs such as .svg0.
const imageKey = /\["\$","[^"]+","(\/images\/[^"]*|https?:\/\/[^"]+\.(?:avif|gif|jpe?g|png|svg|webp)\d+)"/i;
let sawImageElement = false;
for (const file of pages) {
  const payload = await readFile(join(dir, file), "utf8");
  const match = payload.match(imageKey);
  assert.ok(!match, `${file} contains an image path in a React key: ${match?.[1]}`);
  sawImageElement ||= /\["\$","[^"]+",null,\{"src":"\/images\//.test(payload);
}
assert.ok(sawImageElement, "Expected React elements with local image sources");
console.log(`Checked React keys in ${pages.length} discovery payloads.`);
