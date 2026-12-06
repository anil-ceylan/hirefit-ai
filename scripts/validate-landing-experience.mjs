/* global document, innerWidth, window, getComputedStyle */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(process.env.HIREFIT_PLAYWRIGHT || "playwright");
const out = "test-results/landing-v3";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true });
const base = "http://127.0.0.1:5173";
try {
  for (const width of [390, 768, 1100, 1440]) for (const lang of ["TR", "EN"]) {
    const tr = lang === "TR";
    const context = await browser.newContext({ viewport: { width, height: 960 }, reducedMotion: "reduce" });
    await context.addInitScript(lang => {
      localStorage.clear();
      localStorage.setItem("hirefit-lang", lang);
      window.dataLayer = []; // Local event capture only. No analytics provider or remote tracking.
    }, lang);
    let apiCalls = 0, signups = 0;
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      const json = body => route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
      if (url.pathname === "/auth/v1/signup") {
        signups++;
        return json({ id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated",
          email: "landing-fixture@example.invalid", email_confirmed_at: null, identities: [], user_metadata: {} });
      }
      if (url.pathname.startsWith("/auth/v1")) return json({ user: null, session: null });
      if (url.pathname === "/api/auth/signup-status") return json({ exists: false, confirmed: false });
      if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/rest/v1")) { apiCalls++; return json({ success: true, exists: false, authenticated: false }); }
      return url.origin === base ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(base);
    // App defaults to TR; exercise the real selector rather than assuming storage restores language.
    if (!tr) {
      await page.locator(".hf-nav-lang-compact").click();
      await page.getByRole("option", { name: "English", exact: true }).click();
    }
    await page.locator("h1").waitFor();
    assert((await page.locator("h1").innerText()).includes(tr ? "Kariyerini şansa bırakma." : "Don’t leave your career to chance."),
      "Unexpected localized hero: " + await page.locator("h1").innerText());
    assert.equal(await page.locator("video").getAttribute("src"), "/videos/hero-ambient.mp4");
    await page.getByRole("button", { name: tr ? "Örnek Analizi İncele" : "Explore the Example", exact: true }).click();
    assert.equal(await page.locator("#hf-demo-tab-snapshot").evaluate(el => el === document.activeElement), true);
    const before = apiCalls;
    const tabs = page.locator(".hf-demo-tabs [role=tab]");
    assert.equal(await tabs.count(), 4);
    for (let i = 0; i < 4; i++) {
      await tabs.nth(i).click();
      assert.equal(await tabs.nth(i).getAttribute("aria-selected"), "true");
      assert.equal(await page.getByRole("tabpanel").isVisible(), true);
    }
    await tabs.nth(3).press("ArrowRight");
    assert.equal(await tabs.nth(0).evaluate(el => el === document.activeElement && el.getAttribute("aria-selected") === "true"), true);
    await tabs.nth(0).press("End");
    assert.equal(await tabs.nth(3).getAttribute("aria-selected"), "true");
    await tabs.nth(3).press("Home");
    const engine = page.locator(".hf-engine-stages button");
    for (let i = 0; i < 3; i++) { await engine.nth(i).click(); assert.equal(await engine.nth(i).getAttribute("aria-pressed"), "true"); }
    assert.equal(apiCalls, before, "Demo interactions must not call APIs");
    assert.equal(signups, 0);
    const faq = page.locator(".hf-faq-item").first();
    const summary = faq.locator("summary");
    await summary.focus(); await summary.press("Enter");
    assert.equal(await faq.evaluate(el => el.open), true);
    await summary.press("Space");
    assert.equal(await faq.evaluate(el => el.open), false);
    assert.equal(await page.getByRole("link", { name: tr ? "Gizlilik Politikası" : "Privacy Policy", exact: true }).count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    assert.equal(await page.locator(".hf-public-demo .hf-section").evaluate(el => getComputedStyle(el).opacity), "1");
    // Reveal existing viewport-triggered sections before a full-page evidence capture.
    for (const section of await page.locator(".hf-landing-flow-shell > section, .hf-landing-flow-shell > div > section, footer").all()) {
      if (await section.isVisible()) await section.scrollIntoViewIfNeeded();
    }
    await page.locator("h1").scrollIntoViewIfNeeded();
    await page.screenshot({ path: out + "/landing-" + width + "-" + lang + ".png", fullPage: true });
    await page.getByRole("button", { name: tr ? "Kariyer Yolculuğuna Başla" : "Start Your Career Journey", exact: true }).click();
    await page.waitForURL("**/analyze");
    await page.getByRole("button", { name: tr ? "Kariyer Keşfine Başla" : "Start Career Discovery", exact: true }).click();
    await page.waitForURL("**/login?mode=signup&next=**");
    await page.getByPlaceholder(tr ? "İsim Soyisim" : "Full name", { exact: true }).fill("Synthetic Landing Fixture");
    await page.getByPlaceholder(tr ? "E-posta adresi" : "Email address", { exact: true }).fill("landing-fixture@example.invalid");
    await page.getByPlaceholder(tr ? "Şifre" : "Password", { exact: true }).fill("Synthetic-Only-Password-123!");
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL("**/verify-email?email=**");
    assert.equal(signups, 1);
    const events = await page.evaluate(() => window.dataLayer);
    for (const name of ["landing_cta_clicked", "product_demo_interacted", "signup_started", "signup_completed"]) assert(events.some(e => e.event === name), name);
    assert(!JSON.stringify(events).includes("landing-fixture@example.invalid"), "No identity in analytics");
    assert(!JSON.stringify(events).includes("Synthetic-Only"), "No password in analytics");
    assert.deepEqual(errors, []);
    await context.close();
    process.stdout.write("PASS: " + width + "px " + lang + " demo/keyboard/FAQ/no API calls/overflow, mocked signup + sanitized events.\n");
  }
} finally { await browser.close(); }
