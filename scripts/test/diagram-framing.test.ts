import assert from "node:assert/strict";
import test from "node:test";
import { getBySlug } from "@/lib/discoveries";
import { imagePresentation } from "@/lib/images";

test("diagrams and data visualizations render full-frame and retain their alt", () => {
  const nif = getBySlug("national-ignition-facility-fusion-ignition")!;
  const waveform = getBySlug("gravitational-waves-gw150914")!;
  for (const discovery of [nif, waveform]) {
    const image = imagePresentation(discovery);
    assert.equal(image.fullFrame, true);
    assert.equal(image.alt, discovery.imageAlt);
  }
});

test("photographic heroes keep their established presentation", () => {
  const octopus = getBySlug("casper-ghost-octopus")!;
  assert.equal(imagePresentation(octopus).fullFrame, false);
});
