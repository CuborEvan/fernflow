// FernFlow Worker: serves the site from /public.
// It only runs first for the home page (see run_worker_first in wrangler.jsonc), where it makes the
// link-preview tags (og:image, og:url) point at whatever address the site is on, so WhatsApp and
// Facebook show the picture on pages.dev, workers.dev or a custom domain alike. It also tells the
// page which country the visitor is in, so it can show prices for their region.
export default {
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(request);
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.includes("text/html")) return res;
    const origin = new URL(request.url).origin;
    const abs = v => (v && v.startsWith("/") ? origin + v : v);
    // The visitor's country (two letters, e.g. "GB"), so they see prices for their region.
    const country = request.cf && typeof request.cf.country === "string" && /^[A-Z]{2}$/.test(request.cf.country) ? request.cf.country : "";
    const out = new HTMLRewriter()
      .on('meta[property="og:image"], meta[name="twitter:image"], meta[property="og:url"]', {
        element(el) { el.setAttribute("content", abs(el.getAttribute("content"))); }
      })
      .on("head", {
        element(el) { if (country) el.prepend('<script>window.FF_CC="' + country + '"</script>', { html: true }); }
      })
      .transform(res);
    const headers = new Headers(out.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("X-Frame-Options", "SAMEORIGIN");
    headers.set("Cache-Control", "private, max-age=300"); // private: the page differs by country
    return new Response(out.body, { status: out.status, headers });
  }
};
