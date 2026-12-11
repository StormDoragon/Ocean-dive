(() => {
  "use strict";

  const el = id => document.getElementById(id);
  const map = el("deep-time-map");
  const select = el("fossil-select");
  const world = el("map-world");
  const marker = el("locality-marker");
  const mapMessage = el("map-message");
  const presentButton = el("view-present");
  const ancientButton = el("view-ancient");
  const focusButton = el("focus-site");
  const shareButton = el("share-fossil");
  const width = 720;
  const height = 360;
  const focusScale = 2.55;
  let fossils = [];
  let maps;
  let fossil;
  let present = false;
  let focused = false;
  let imageRequest = 0;
  let shareRequest = 0;
  let loadedFile = "";
  let pendingFile = "";
  const timelineButtons = new Map();

  function text(id, value) { el(id).textContent = value; }
  function show(id, visible) { el(id).toggleAttribute("hidden", !visible); }

  async function loadJSON(file) {
    const response = await fetch("/deep-time/" + file);
    if (!response.ok) throw Error("Could not load " + file);
    return response.json();
  }

  function point() {
    const lat = present ? fossil.latitude : fossil.paleoLatitude;
    const lon = present ? fossil.longitude : fossil.paleoLongitude;
    return { x: (lon + 180) * 2, y: (90 - lat) * 2, lat, lon };
  }

  function coordinate(value, positive, negative) {
    const rounded = Math.round(Math.abs(value) * 10) / 10;
    return rounded.toFixed(1) + "°" + (rounded === 0 ? "" : value < 0 ? negative : positive);
  }

  function positionMap() {
    if (!fossil) return;
    const { x, y } = point();
    const scale = focused ? focusScale : 1;
    const tx = Math.max(width * (1 - scale), Math.min(0, width / 2 - x * scale));
    const ty = Math.max(height * (1 - scale), Math.min(0, height / 2 - y * scale));
    world.setAttribute("transform", "translate(" + tx + " " + ty + ") scale(" + scale + ")");
    marker.setAttribute("transform", "translate(" + x + " " + y + ")");
    show("map-axis", !focused);

    // Keep the pin and its caption legible at both map scales and viewport widths.
    const displayWidth = map.getBoundingClientRect().width || width;
    const symbolScale = Math.min(2.5, Math.max(0.8, width / displayWidth));
    el("marker-symbol").setAttribute("transform", "scale(" + symbolScale / scale + ")");
    const label = el("pin-text");
    label.textContent = fossil.name;
    const labelWidth = Math.ceil(label.getComputedTextLength()) + 13;
    const screenX = x * scale + tx;
    const screenY = y * scale + ty;
    const onLeft = screenX + (labelWidth + 20) * symbolScale > width - 3;
    const below = screenY < 27 * symbolScale;
    const labelX = onLeft ? -labelWidth - 13 : 13;
    const labelY = below ? 6 : -25;
    const cornerX = onLeft ? -13 : 13;
    const cornerY = below ? 13 : -13;
    el("pin-leader").setAttribute("d", "M0 0L" + cornerX + " " + cornerY);
    const box = el("pin-box");
    box.setAttribute("x", labelX);
    box.setAttribute("y", labelY);
    box.setAttribute("width", labelWidth);
    box.setAttribute("height", 19);
    label.setAttribute("x", labelX + 6.5);
    label.setAttribute("y", labelY + 9.5);
  }

  function displaySlice(file) {
    if (pendingFile === file) return;
    const revision = ++imageRequest;
    pendingFile = "";
    if (loadedFile === file) {
      map.removeAttribute("aria-busy");
      mapMessage.hidden = true;
      show("map-world", true);
      show("locality-marker", true);
      positionMap();
      return;
    }

    pendingFile = file;
    map.setAttribute("aria-busy", "true");
    mapMessage.textContent = "Loading map…";
    mapMessage.hidden = false;
    show("map-world", false);
    const image = new Image();
    image.onload = () => {
      if (revision !== imageRequest) return;
      pendingFile = "";
      loadedFile = file;
      el("landmap").setAttribute("href", file);
      show("map-world", true);
      show("locality-marker", true);
      positionMap();
      map.removeAttribute("aria-busy");
      mapMessage.hidden = true;
    };
    image.onerror = () => {
      if (revision !== imageRequest) return;
      pendingFile = "";
      map.removeAttribute("aria-busy");
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "Retry map";
      retry.addEventListener("click", () => displaySlice(file));
      mapMessage.replaceChildren("This map could not be loaded.", retry);
    };
    image.src = file;
  }

  function safeLink(link, url, label) {
    const target = new URL(url, location.href);
    if (target.protocol !== "https:" && target.origin !== location.origin) return;
    link.href = target.href;
    link.textContent = label;
  }

  function updateSources() {
    const taxon = fossil.scientificName && fossil.scientificName !== fossil.name ? fossil.scientificName : "";
    const subtitle = [fossil.commonName, taxon].filter(Boolean).join(" · ");
    text("fossil-taxon", subtitle);
    show("fossil-taxon", Boolean(subtitle));
    safeLink(el("fossil-source"), fossil.sourceUrl, fossil.sourceName);
    text("locality-note", fossil.localityNote || "");
    show("locality-note", Boolean(fossil.localityNote));
    const links = [...(fossil.links || [])];
    if (!present && maps.paperUrl) links.push({label: "Paleogeography research paper", url: maps.paperUrl});
    const extra = el("additional-links");
    extra.replaceChildren();
    for (const entry of links) {
      const link = document.createElement("a");
      safeLink(link, entry.url, entry.label);
      extra.append(link);
    }
    safeLink(el("map-source"), present ? maps.modernSourceUrl : maps.sourceUrl, present ? maps.modernSource : maps.model);
    safeLink(el("map-license"), present ? maps.modernLicenseUrl : maps.licenseUrl, present ? maps.modernLicense : maps.license);
    text("map-method", present ? "Present-day land is generalized to show the whole world at this scale." : [maps.note, maps.rotation].filter(Boolean).join(" "));
  }

  function render() {
    ++shareRequest;
    show("share-status", false);
    show("share-fallback", false);
    const ma = present ? 0 : fossil.mapMa;
    const slice = maps.slices[ma];
    select.value = fossil.id;
    for (const [id, button] of timelineButtons) {
      if (id === fossil.id) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
    text("fossil-name", fossil.name);
    text("fossil-age", fossil.age);
    text("fossil-period", fossil.period);
    text("locality-name", fossil.place);
    text("fossil-description", fossil.description);
    text("view-caption", present ? "Modern geography" : "Reconstructed Earth");
    const date = present ? "Present day" : ma + " million years ago";
    text("map-age", date);
    text("map-title", fossil.name + " fossil locality · " + date);
    const { lat, lon } = point();
    const coords = coordinate(lat, "N", "S") + ", " + coordinate(lon, "E", "W");
    text("site-coords", (present ? "Site today" : "Ancient site") + " · " + coords);
    text("map-desc", fossil.place + ". " + (present ? "Modern" : "Estimated ancient") + " site coordinates " + coords + ".");
    ancientButton.setAttribute("aria-pressed", String(!present));
    presentButton.setAttribute("aria-pressed", String(present));
    focusButton.setAttribute("aria-pressed", String(focused));
    focusButton.querySelector("span").textContent = focused ? "World view" : "Focus site";
    show("margin-key", !present);
    updateSources();
    displaySlice(slice.file);
    positionMap();
  }

  function viewURL() {
    const url = new URL(location.href);
    url.searchParams.set("fossil", fossil.id);
    if (present) url.searchParams.set("view", "present");
    else url.searchParams.delete("view");
    if (focused) url.searchParams.set("focus", "site");
    else url.searchParams.delete("focus");
    return url;
  }

  function navigate(next, nextPresent, nextFocus) {
    if (next === fossil && nextPresent === present && nextFocus === focused) return;
    fossil = next;
    present = nextPresent;
    focused = nextFocus;
    const nextURL = viewURL();
    if (nextURL.href !== location.href) history.pushState(history.state, "", nextURL);
    render();
  }

  function restore() {
    const params = new URL(location.href).searchParams;
    const selection = fossils.find(item => item.id === params.get("fossil"));
    fossil = selection || fossils[0];
    present = params.get("view") === "present";
    focused = params.get("focus") === "site";
    if ((!selection && params.has("fossil")) ||
        (params.has("view") && !present) ||
        (params.has("focus") && !focused)) {
      history.replaceState(history.state, "", viewURL());
    }
    render();
    if (!selection && params.has("fossil")) {
      text("share-status", "That fossil is unavailable. Showing " + fossil.name + ".");
      show("share-status", true);
    }
  }

  async function share() {
    const revision = ++shareRequest;
    const url = viewURL().href;
    try {
      await navigator.clipboard.writeText(url);
      if (shareRequest !== revision) return;
      text("share-status", "Link copied.");
      show("share-status", true);
      show("share-fallback", false);
    } catch {
      if (shareRequest !== revision) return;
      show("share-status", false);
      show("share-fallback", true);
      el("share-link").value = url;
      el("share-link").focus();
      el("share-link").select();
    }
  }

  async function init() {
    [fossils, maps] = await Promise.all([loadJSON("fossils.json"), loadJSON("maps.json")]);
    if (!fossils.length || !maps.slices[0] || fossils.some(item => !maps.slices[item.mapMa])) throw Error("Incomplete map data");
    for (const item of fossils) {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.name;
      select.append(option);
    }
    for (const item of [...fossils].sort((a, b) => b.mapMa - a.mapMa)) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.fossil = item.id;
      const name = document.createElement("strong");
      name.textContent = item.name;
      const period = document.createElement("small");
      period.textContent = item.period;
      button.append(name, period);
      button.addEventListener("click", () => navigate(item, present, focused));
      el("time-list").append(button);
      timelineButtons.set(item.id, button);
    }
    select.addEventListener("change", () => navigate(fossils.find(f => f.id === select.value), present, focused));
    ancientButton.addEventListener("click", () => navigate(fossil, false, focused));
    presentButton.addEventListener("click", () => navigate(fossil, true, focused));
    focusButton.addEventListener("click", () => navigate(fossil, present, !focused));
    shareButton.addEventListener("click", share);
    window.addEventListener("popstate", restore);
    if ("ResizeObserver" in window) new ResizeObserver(positionMap).observe(map);
    else window.addEventListener("resize", positionMap);
    shareButton.disabled = false;
    show("load-status", false);
    show("atlas-content", true);
    restore();
  }
  init().catch(() => {
    show("atlas-content", false);
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Reload explorer";
    retry.addEventListener("click", () => location.reload());
    const status = el("load-status");
    status.replaceChildren("The fossil explorer could not be loaded. ", retry);
    status.hidden = false;
  });
})();
