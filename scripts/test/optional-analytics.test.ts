import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createOptionalAnalytics, measurementId, optOutKey, preferenceKey, publicPage } from "../../src/lib/optional-analytics";

function fixture(origin = "https://thenucleon.com") {
  const storage = new Map<string, string>();
  const requests: string[] = [];
  const cookies: string[] = [];
  const tags: { src: string; referrerPolicy: string; removed?: boolean; onload?: () => void; remove(): void }[] = [];
  const navigator = { doNotTrack: "0", globalPrivacyControl: false };
  const win = { navigator, location: { origin }, localStorage: { getItem: (key: string) => storage.get(key) },
    [optOutKey]: undefined as boolean | undefined, nucleonAnalytics: [] as IArguments[] };
  const doc = {
    get cookie() { return "_ga=test; _ga_HN8PW6V5EW=test; saved=other"; },
    set cookie(value: string) { cookies.push(value); },
    head: { appendChild(tag: { src: string }) { requests.push(tag.src); } },
    createElement() {
      const tag = { src: "", referrerPolicy: "", remove: () => { tag.removed = true; }, removed: false };
      tags.push(tag);
      return tag;
    },
  };
  const engine = createOptionalAnalytics(win as unknown as Window, doc as unknown as Document);
  const commands = () => win.nucleonAnalytics.map((command) => Array.from(command));
  const views = () => commands().filter(([kind]) => kind === "event");
  return { storage, requests, cookies, tags, navigator, win, engine, commands, views };
}

test("does not contact Google with no decision, after rejection, or on preview", () => {
  const f = fixture();
  f.engine.view("/");
  f.storage.set(preferenceKey, "declined");
  f.engine.view("/discoveries");
  assert.equal(f.win[optOutKey], true);
  assert.deepEqual(f.requests, []);
  assert.deepEqual(f.commands(), []);
  assert.deepEqual(f.cookies, []);
  const preview = fixture("https://preview.example");
  preview.storage.set(preferenceKey, "accepted");
  preview.engine.view("/");
  assert.deepEqual(preview.requests, []);
});

test("GPC and DNT override saved acceptance", () => {
  for (const signal of [{ globalPrivacyControl: true }, { doNotTrack: "1" }, { doNotTrack: "yes" }]) {
    const f = fixture();
    f.storage.set(preferenceKey, "accepted");
    Object.assign(f.navigator, signal);
    f.engine.view("/");
    assert.deepEqual(f.requests, []);
    assert.equal(f.win[optOutKey], true);
  }
});

test("sends one explicit page view per canonical navigation with no source URL, ad signals, or extra events", () => {
  const f = fixture();
  f.storage.set(preferenceKey, "accepted");
  f.engine.view("/timeline/");
  f.engine.view("/timeline");
  f.engine.view("/discoveries");
  f.engine.view("/timeline");
  assert.equal(f.requests.length, 1);
  assert.match(f.requests[0], new RegExp(measurementId));
  assert.equal(f.tags[0].referrerPolicy, "no-referrer");
  assert.deepEqual(f.commands().slice(0, 2), [
    ["consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" }],
    ["consent", "update", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" }],
  ]);
  const config = f.commands().find(([kind]) => kind === "config")?.[2];
  assert.equal(config.allow_google_signals, false);
  assert.equal(config.allow_ad_personalization_signals, false);
  assert.equal(config.send_page_view, false);
  assert.deepEqual(f.views().map(([, name, data]) => [name, data.page_location, data.page_referrer]), [
    ["page_view", "https://thenucleon.com/timeline", ""],
    ["page_view", "https://thenucleon.com/discoveries", ""],
    ["page_view", "https://thenucleon.com/timeline", ""],
  ]);
});

test("skips query, fragment, encoded input, and private or interactive paths", () => {
  const f = fixture();
  f.storage.set(preferenceKey, "accepted");
  for (const path of ["/?q=private", "/timeline#secret", "/ask", "/api/ask", "/saved/items", "/corrections", "/a%40b"]) {
    assert.equal(publicPage(path), null);
    f.engine.view(path);
  }
  assert.deepEqual(f.requests, []);
  assert.equal(publicPage("/"), "https://thenucleon.com/");
});

test("withdrawal aborts in-flight load, clears queues/cookies, and prevents further views", () => {
  const f = fixture();
  f.storage.set(preferenceKey, "accepted");
  f.engine.view("/");
  f.storage.set(preferenceKey, "declined");
  f.engine.stop();
  assert.equal(f.win[optOutKey], true);
  assert.equal(f.tags[0].removed, true);
  assert.deepEqual(f.commands(), []);
  assert.equal(f.cookies.length, 4);
  assert(f.cookies.every((cookie) => cookie.startsWith("_ga")));
  f.engine.view("/timeline");
  assert.equal(f.requests.length, 1);
});

test("withdrawal after loading stops later views without a second tag", () => {
  const f = fixture();
  f.storage.set(preferenceKey, "accepted");
  f.engine.view("/");
  f.tags[0].onload?.();
  f.storage.set(preferenceKey, "declined");
  f.engine.stop();
  f.engine.view("/timeline");
  assert.equal(f.views().length, 1);
  f.storage.set(preferenceKey, "accepted");
  f.engine.view("/timeline");
  assert.equal(f.views().length, 2);
  assert.equal(f.requests.length, 1);
});


test("sitewide footer mounts preferences and links to the privacy notice", () => {
  const footer = readFileSync(new URL("../../src/components/SiteFooter.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../../src/app/layout.tsx", import.meta.url), "utf8");
  assert.match(footer, /<AnalyticsPreferences\s*\/>/);
  assert.match(footer, /<Link href="\/privacy"/);
  assert.match(layout, /<SiteFooter\s*\/>/);
});
