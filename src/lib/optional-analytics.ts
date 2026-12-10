export const measurementId = "G-HN8PW6V5EW";
export const preferenceKey = "nucleon-analytics-v1";
export const optOutKey = `ga-disable-${measurementId}` as const;
type Preference = "accepted" | "declined";
type AnalyticsWindow = Window & {
  [optOutKey]?: boolean;
  nucleonAnalytics?: IArguments[];
  doNotTrack?: string;
};
type NavigatorSignals = Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };

export function privacySignal(win: AnalyticsWindow) {
  const nav = win.navigator as NavigatorSignals;
  return nav.globalPrivacyControl === true ||
    [nav.doNotTrack, nav.msDoNotTrack, win.doNotTrack].some((value) => value === "1" || value === "yes");
}

export function preference(win: AnalyticsWindow): Preference | null {
  try {
    const value = win.localStorage.getItem(preferenceKey);
    return value === "accepted" || value === "declined" ? value : null;
  } catch {
    return null;
  }
}

export function remember(win: AnalyticsWindow, decision: Preference) {
  try {
    win.localStorage.setItem(preferenceKey, decision);
    return true;
  } catch {
    return false;
  }
}

export function publicPage(path: string) {
  // Do not report freeform input surfaces. Restrict remaining paths to public slug characters,
  // so passing a query, fragment, or encoded input by accident cannot send it.
  if (!/^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?)?$/.test(path)) return null;
  if (/^\/(?:ask|api|saved|corrections)(?:\/|$)/i.test(path)) return null;
  return `https://thenucleon.com${path.replace(/\/$/, "") || "/"}`;
}

const advertisingDenied = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
};

export function createOptionalAnalytics(win: AnalyticsWindow, doc: Document) {
  let script: HTMLScriptElement | undefined;
  let lastPage: string | null = null;
  let configured = false;
  let mayHaveSetCookies = false;

  function gtag(...command: unknown[]) {
    if (!command.length) return;
    (win.nucleonAnalytics ??= []).push(arguments);
  }

  function stop() {
    win[optOutKey] = true;
    lastPage = null;
    // A script still in flight must never process a queued page view after withdrawal.
    if (script && !configured) {
      script.remove();
      script = undefined;
      if (win.nucleonAnalytics) win.nucleonAnalytics.length = 0;
    }
    if (!mayHaveSetCookies) return;
    for (const cookie of doc.cookie.split(";")) {
      const name = cookie.trim().split("=")[0];
      if (name !== "_ga" && name !== "_ga_HN8PW6V5EW") continue;
      doc.cookie = `${name}=; Max-Age=0; Path=/; Secure`;
      doc.cookie = `${name}=; Max-Age=0; Path=/; Domain=thenucleon.com; Secure`;
    }
  }

  function view(path: string) {
    if (win.location.origin !== "https://thenucleon.com" || privacySignal(win) || preference(win) !== "accepted") {
      stop();
      return;
    }
    const page = publicPage(path);
    if (!page) {
      lastPage = null;
      return;
    }
    win[optOutKey] = false;
    if (!script) {
      const tag = doc.createElement("script");
      tag.async = true;
      tag.referrerPolicy = "no-referrer";
      tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}&l=nucleonAnalytics`;
      tag.onload = () => {
        if (script === tag) configured = true;
      };
      tag.onerror = () => {
        if (script !== tag) return;
        stop();
      };
      script = tag;
      // Basic consent mode: these are queued only after the visitor opts in.
      // Do not load the Google tag or send denied-mode pings beforehand.
      gtag("consent", "default", { ...advertisingDenied, analytics_storage: "denied" });
      gtag("consent", "update", { ...advertisingDenied, analytics_storage: "granted" });
      gtag("js", new Date());
      gtag("config", measurementId, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_flags: "SameSite=Lax;Secure",
        page_location: page,
        page_referrer: "",
        page_title: "The Nucleon",
        ignore_referrer: true,
      });
      mayHaveSetCookies = true;
      doc.head.appendChild(tag);
    }
    if (lastPage === page) return;
    lastPage = page;
    gtag("event", "page_view", {
      send_to: measurementId,
      page_location: page,
      page_referrer: "",
      page_title: "The Nucleon",
      ignore_referrer: true,
    });
  }

  return { view, stop };
}
