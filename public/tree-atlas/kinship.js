(() => {
  "use strict";

  window.createKinship = function createKinship({ nodes, showPaths, clearPaths }) {
    const host = document.getElementById("kinship");
    const entry = document.getElementById("kinship-open");
    const byId = new Map(nodes.map(node => [node.id, node]));
    const groups = new Set(nodes.map(node => node.parent));
    const species = nodes.filter(node => !groups.has(node.id)).sort((a, b) => a.name.localeCompare(b.name));
    const normalize = text => text.trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    const names = new Map();
    const paths = new Map();
    for (const node of species) {
      for (const name of [node.name, node.latin, node.id]) names.set(normalize(name), node.id);
      const lineage = [];
      for (let item = node; item; item = byId.get(item.parent)) lineage.unshift(item.id);
      paths.set(node.id, lineage);
    }

    host.innerHTML = `
      <section class="kin-panel" aria-label="Explore kinship">
        <div class="kin-panel-top">
          <div class="kin-modes" role="group" aria-label="Kinship activity">
            <button type="button" id="kin-mode-quiz" aria-controls="kin-quiz">Whale challenge</button>
            <button type="button" id="kin-mode-compare" aria-controls="kin-compare">Compare species</button>
          </div>
          <button type="button" id="kin-close" aria-label="Close kinship panel" title="Close kinship panel">×</button>
        </div>
        <div id="kin-quiz">
          <h2 id="kin-question" tabindex="-1">Which is more closely related to a blue whale?</h2>
          <div class="kin-choices" id="kin-choices" role="group" aria-labelledby="kin-question">
            <button type="button" data-choice="shark">Whale shark</button>
            <button type="button" data-choice="human">Human</button>
          </div>
          <div id="kin-answer" hidden>
            <h3 id="kin-verdict" tabindex="-1"></h3>
            <p>Humans and blue whales share a placental mammal ancestor. Follow their path farther back to the jawed vertebrates, where the whale shark joins them in this atlas.</p>
            <div class="kin-legend" aria-label="Highlighted species"></div>
          </div>
        </div>
        <div id="kin-compare" hidden>
          <h2 class="kin-sr-only">Compare two species</h2>
          <form id="kin-form" novalidate>
            <label>First species<input id="kin-first" type="text" list="kin-species" placeholder="Common or scientific name" autocomplete="off" spellcheck="false"></label>
            <label>Second species<input id="kin-second" type="text" list="kin-species" placeholder="Common or scientific name" autocomplete="off" spellcheck="false"></label>
            <button type="submit" id="kin-submit">Trace ancestry</button>
            <datalist id="kin-species"></datalist>
          </form>
          <p id="kin-error" role="alert" hidden></p>
          <div id="kin-result" hidden>
            <h3 id="kin-ancestor" tabindex="-1"></h3>
            <p id="kin-explanation"></p>
            <div class="kin-legend" aria-label="Highlighted species"></div>
            <details id="kin-paths">
              <summary>Read both paths</summary>
              <ul id="kin-path-list"></ul>
            </details>
          </div>
        </div>
        <div id="kin-sharing" class="kin-sharing">
          <button id="kin-share" type="button">Copy challenge link</button>
          <span id="kin-share-status" role="status"></span>
          <input id="kin-share-url" type="url" aria-label="Link to copy" readonly hidden>
        </div>
      </section>`;

    const get = id => host.querySelector("#" + id);
    const first = get("kin-first");
    const second = get("kin-second");
    const quiz = get("kin-quiz");
    const comparison = get("kin-compare");
    const answer = get("kin-answer");
    const result = get("kin-result");
    const share = get("kin-share");
    const shareStatus = get("kin-share-status");
    const shareURL = get("kin-share-url");
    const error = get("kin-error");
    const choices = get("kin-choices");
    const list = get("kin-species");
    let active = "";
    let highlighted = false;
    let shareVersion = 0;

    for (const node of species) {
      const option = document.createElement("option");
      option.value = node.name;
      option.label = node.latin;
      list.append(option);
    }

    function featureURL(mode, a, b) {
      const url = new URL(window.location.href);
      for (const key of ["challenge", "compare", "with"]) url.searchParams.delete(key);
      if (mode === "quiz") url.searchParams.set("challenge", "whale");
      if (mode === "pair") {
        url.searchParams.set("compare", a || "edit");
        if (a && b) url.searchParams.set("with", b);
      }
      return url;
    }

    function navigate(mode, a, b, replace = false) {
      const url = featureURL(mode, a, b);
      if (url.href !== window.location.href) {
        const method = replace ? "replaceState" : "pushState";
        window.history[method](window.history.state, "", url);
      }
    }

    function clearHighlight() {
      if (highlighted) clearPaths();
      highlighted = false;
    }

    function highlight(ids, ancestor) {
      showPaths(ids.map(id => paths.get(id)), ancestor);
      highlighted = true;
    }

    function clearShareStatus() {
      shareVersion++;
      shareStatus.textContent = "";
      shareURL.hidden = true;
      shareURL.value = "";
    }

    function clearError() {
      first.removeAttribute("aria-invalid");
      second.removeAttribute("aria-invalid");
      first.removeAttribute("aria-describedby");
      second.removeAttribute("aria-describedby");
      error.hidden = true;
      error.textContent = "";
    }

    function setError(message, field) {
      error.textContent = message;
      error.hidden = false;
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", "kin-error");
      field.focus();
    }

    function legend(container, ids) {
      const entries = ids.map((id, index) => {
        const span = document.createElement("span");
        span.className = "kin-key kin-path-" + (index + 1);
        span.textContent = byId.get(id).name;
        return span;
      });
      container.querySelector(".kin-legend").replaceChildren(...entries);
    }

    function showPanel(mode) {
      active = mode;
      host.hidden = false;
      entry.setAttribute("aria-expanded", "true");
      quiz.hidden = mode !== "quiz";
      comparison.hidden = mode !== "pair";
      get("kin-mode-quiz").setAttribute("aria-pressed", String(mode === "quiz"));
      get("kin-mode-compare").setAttribute("aria-pressed", String(mode === "pair"));
      clearShareStatus();
      clearError();
    }

    function showQuiz(focus = false) {
      showPanel("quiz");
      clearHighlight();
      answer.hidden = true;
      choices.hidden = false;
      share.textContent = "Copy challenge link";
      get("kin-sharing").hidden = false;
      if (focus) get("kin-question").focus();
    }

    function reveal(choice) {
      const ids = ["blue-whale", "human", "shark"];
      get("kin-verdict").textContent = choice === "human" ? "Correct. A human is closer." : "It’s the human.";
      legend(answer, ids);
      choices.hidden = true;
      answer.hidden = false;
      highlight(ids, "placentals");
      get("kin-verdict").focus();
    }

    function clearResult() {
      result.hidden = true;
      delete result.dataset.first;
      delete result.dataset.second;
      delete result.dataset.ancestor;
      get("kin-sharing").hidden = true;
      clearHighlight();
      clearShareStatus();
    }

    function showPair(a, b) {
      showPanel("pair");
      clearResult();
      first.value = byId.get(a)?.name || "";
      second.value = byId.get(b)?.name || "";
      if (paths.has(a) && paths.has(b) && a !== b) tracePair(a, b);
    }

    function showStarterPair(replace) {
      navigate("pair", "human", "blue-whale", replace);
      showPair("human", "blue-whale");
    }

    function tracePair(a, b) {
      const left = paths.get(a), right = paths.get(b);
      let ancestor = left[0];
      for (let i = 1; i < Math.min(left.length, right.length); i++) {
        if (left[i] !== right[i]) break;
        ancestor = left[i];
      }
      const node = byId.get(ancestor);
      first.value = byId.get(a).name;
      second.value = byId.get(b).name;
      result.dataset.first = a;
      result.dataset.second = b;
      result.dataset.ancestor = ancestor;
      get("kin-ancestor").textContent = node.name;
      let explanation = ancestor === "life"
        ? "These paths meet at Cellular life, the broadest group shown here."
        : "This is the closest shared group shown for these two species. Some intermediate lineages are omitted.";
      if (["life", "archaea", "asgard"].includes(ancestor) && (left.includes("eukaryotes") || right.includes("eukaryotes"))) {
        explanation += " The eukaryote path traces its host lineage to an archaeal ancestor. Mitochondria have a separate bacterial ancestry.";
      }
      get("kin-explanation").textContent = explanation;
      legend(result, [a, b]);
      get("kin-paths").open = false;
      const pathItems = [left, right].map(lineage => {
        const item = document.createElement("li");
        const branch = lineage.slice(lineage.indexOf(ancestor));
        item.textContent = branch.map(id => byId.get(id).name).join(" → ");
        return item;
      });
      get("kin-path-list").replaceChildren(...pathItems);
      result.hidden = false;
      share.textContent = "Copy comparison link";
      get("kin-sharing").hidden = false;
      highlight([a, b], ancestor);
    }

    function closePanel(focus = false) {
      if (!active) return;
      clearHighlight();
      clearShareStatus();
      active = "";
      host.hidden = true;
      entry.setAttribute("aria-expanded", "false");
      if (focus) entry.focus();
    }

    function close(focus = false) {
      if (!active) return;
      navigate("", null, null, true);
      closePanel(focus);
    }

    function restoreFromURL() {
      const params = new URLSearchParams(window.location.search);
      if (params.get("challenge") === "whale") { showQuiz(); return; }
      if (params.has("compare")) {
        const a = params.get("compare"), b = params.get("with");
        if (a === "1" && !params.has("with")) { showStarterPair(true); return; }
        if (paths.has(a) && paths.has(b) && a !== b) { showPair(a, b); return; }
        showPair();
        if (a !== "edit" || params.has("with")) {
          navigate("pair", null, null, true);
          error.textContent = "Choose two different species from the atlas.";
          error.hidden = false;
        }
        return;
      }
      closePanel(host.contains(document.activeElement));
    }

    entry.addEventListener("click", () => {
      if (active === "quiz") { close(true); return; }
      navigate("quiz");
      showQuiz(true);
    });
    get("kin-close").addEventListener("click", () => close(true));
    get("kin-mode-quiz").addEventListener("click", () => { navigate("quiz"); showQuiz(true); });
    get("kin-mode-compare").addEventListener("click", () => {
      if (active === "pair") { first.focus(); return; }
      showStarterPair(false);
      get("kin-ancestor").focus();
    });
    host.addEventListener("keydown", event => {
      if (event.key === "Escape" && event.target.tagName !== "INPUT") {
        event.preventDefault();
        close(true);
      }
    });
    choices.addEventListener("click", event => {
      const choice = event.target.closest("button[data-choice]");
      if (choice && !choices.hidden) reveal(choice.dataset.choice);
    });
    get("kin-form").addEventListener("input", () => {
      clearError();
      if (!result.hidden) {
        clearResult();
        navigate("pair");
      }
    });
    get("kin-form").addEventListener("submit", event => {
      event.preventDefault();
      clearError();
      const a = names.get(normalize(first.value)), b = names.get(normalize(second.value));
      if (!a || !b) { setError("Choose an atlas species by its common or scientific name.", a ? second : first); return; }
      if (a === b) { setError("Choose two different species to compare.", second); return; }
      const editing = new URLSearchParams(window.location.search).get("compare") === "edit";
      navigate("pair", a, b, editing);
      clearShareStatus();
      tracePair(a, b);
      get("kin-ancestor").focus();
    });
    share.addEventListener("click", async () => {
      const current = ++shareVersion;
      const url = featureURL(active, result.dataset.first, result.dataset.second);
      try {
        await navigator.clipboard.writeText(url.href);
        if (current === shareVersion) {
          shareStatus.textContent = "Link copied.";
          shareURL.hidden = true;
        }
      } catch {
        if (current === shareVersion) {
          shareURL.value = url.href;
          shareURL.hidden = false;
          shareURL.focus();
          shareURL.select();
          shareStatus.textContent = "Copy the selected link.";
        }
      }
    });
    window.addEventListener("popstate", restoreFromURL);
    restoreFromURL();
    return { close };
  };
})();
