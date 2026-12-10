import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How The Nucleon handles optional analytics and your preferences.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="container-page py-12">
      <article className="max-w-2xl space-y-6 leading-relaxed text-slate-200">
        <h1 className="text-4xl font-semibold text-white">Privacy</h1>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-white">Optional Google Analytics</h2>
          <p>If you choose to allow analytics, The Nucleon uses Google Analytics to measure which public pages are viewed. It does not load unless you accept, and it stays off when your browser sends Global Privacy Control or Do Not Track.</p>
          <p>The measurement records public page addresses without query strings or fragments; we do not supply referrer addresses, search text, saved items, or correction submissions. The Google tag can use analytics cookies to distinguish browsers and sessions. Google receives the technical information needed to process the request, such as the IP address and browser information. We do not use this setup for personalized ads or Google signals.</p>
          <p>Use <strong>Analytics preferences</strong> in the footer at any time to reject analytics and stop future page views from being sent. This does not erase earlier data already received by Google. Your choice is saved in this browser, not in an account.</p>
          <p>Learn more about <a className="underline" href="https://policies.google.com/technologies/partner-sites" rel="noreferrer">how Google uses information from sites that use its services</a>.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-white">Site traffic and hosting</h2>
          <p>The live site separately uses Cloudflare Web Analytics for aggregate traffic and performance. That service does not use cookies and is not controlled by the optional Google Analytics setting above.</p>
        </section>
        <p><Link className="underline" href="/about">About The Nucleon</Link></p>
      </article>
    </div>
  );
}
