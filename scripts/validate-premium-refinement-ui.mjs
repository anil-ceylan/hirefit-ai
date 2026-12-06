/* global document, getComputedStyle, innerWidth */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.HIREFIT_PLAYWRIGHT || "playwright");
const output = resolve("test-results/rebrand-v21");
mkdirSync(output, { recursive: true });
const base = "http://127.0.0.1:5173";
// Only the public project URL is read. Every non-local request is mocked or aborted.
const env = [".env", ".env.local"].map(f => {
  try { return readFileSync(f, "utf8"); } catch { return ""; }
}).join("\n");
const publicUrl = [...env.matchAll(/^VITE_SUPABASE_URL\s*=\s*["']?([^\s"']+)/gm)].at(-1)?.[1];
assert(publicUrl);
const storageKey = "sb-" + new URL(publicUrl).hostname.split(".")[0] + "-auth-token";
const user = { id: "00000000-0000-4000-8000-000000000001", email: "fixture@example.invalid",
  email_confirmed_at: "2026-01-01T00:00:00Z", aud: "authenticated", role: "authenticated",
  user_metadata: { full_name: "Synthetic UI Fixture" }, app_metadata: {} };
const profile = { user_id: user.id, onboarding_completed: true,
  basic_profile: { fullName: "Synthetic UI Fixture" }, career_snapshot: { readinessScore: 84 },
  career_goals: { targetRoles: ["data_analyst"] }, skills: ["SQL"] };
const report = { id: user.id, role: "SYNTHETIC REPORT — NOT A REAL ANALYSIS", alignment_score: 84,
  created_at: "2026-01-01T00:00:00Z", matched_skills: ["Test fixture"], missing_skills: ["Test fixture"] };
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const width of [390, 768, 1100, 1440]) {
    for (const lang of ["TR", "EN"]) {
      const context = await browser.newContext({ viewport: { width, height: 960 }, reducedMotion: "reduce" });
      await context.addInitScript(({ storageKey, user, lang }) => {
        localStorage.setItem("hirefit-lang", lang);
        localStorage.setItem(storageKey, JSON.stringify({ access_token: "fixture-token", refresh_token: "fixture-refresh",
          token_type: "bearer", expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, user }));
      }, { storageKey, user, lang });
      await context.route("**/*", route => {
        const url = new URL(route.request().url());
        const json = body => route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
        if (url.pathname.startsWith("/auth/v1")) return json(user);
        if (url.pathname.startsWith("/rest/v1")) return json(url.pathname.includes("analyses") ? report : []);
        if (url.pathname === "/api/career-profile") return json({ exists: true, authenticated: true, onboarding_completed: true, profile });
        if (url.pathname === "/api/career-progress") return json({ snapshots: [], growth: { careerScore: 84 } });
        if (url.pathname === "/api/entitlements") return json({ success: true, plan: "free", is_pro: false, analysis_count: 0, free_limit: 2, allowed: true });
        if (url.pathname === "/api/opportunity-radar") return json({ success: true, opportunities: [], meta: { candidate_limit: 200, candidates_truncated: false } });
        if (url.pathname.startsWith("/api/")) return json({ success: true, action: null, cases: [] });
        return url.origin === base ? route.continue() : route.abort();
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.goto(base);
      if (lang === "EN") {
        await page.locator(".hf-nav-lang-compact").click();
        await page.getByRole("option", { name: "English", exact: true }).click();
        await page.getByRole("heading", { name: /Don’t leave your career to chance/ }).waitFor();
      }
      const brand = page.locator(".hf-footer-brand");
      await brand.scrollIntoViewIfNeeded();
      const logo = await brand.locator("img").evaluate(el => ({
        loaded: el.complete && el.naturalWidth > 0,
        visible: el.getBoundingClientRect().width >= 38,
        background: getComputedStyle(el.parentElement).backgroundColor,
      }));
      assert.deepEqual(logo, { loaded: true, visible: true, background: "rgba(0, 0, 0, 0)" });
      await brand.focus();
      assert.notEqual(await brand.evaluate(el => getComputedStyle(el).outlineStyle), "none");
      await page.keyboard.press("Tab");
      assert.equal(await page.getByRole("link", { name: "LinkedIn", exact: true }).evaluate(el => el === document.activeElement), true);
      const footer = page.locator("footer");
      if (lang === "TR") {
        assert.equal(await page.getByText("Ücretsiz başla. İlk hamleni bul.", { exact: true }).count(), 1);
        assert.equal(await page.getByText("Closed beta", { exact: true }).count(), 0);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await footer.screenshot({ path: output + "/footer-" + width + "-" + lang + ".png" });
      await page.evaluate(() => document.querySelector("video")?.getAttribute("src")).then(src => assert.equal(src, "/videos/hero-ambient.mp4"));
      await page.locator("h1").scrollIntoViewIfNeeded();
      await page.screenshot({ path: output + "/landing-" + width + "-" + lang + ".png" });
      await page.goto(base + "/dashboard");
      if (lang === "EN") {
        await page.locator(".hf-nav-lang-compact").click();
        await page.getByRole("option", { name: "English", exact: true }).click();
      }
      await page.locator(".hf-weekly-center").waitFor();
      assert.equal(await page.locator(".hf-weekly-btn").first().evaluate(el => getComputedStyle(el).color), "rgb(11, 13, 16)");
      await page.screenshot({ path: output + "/dashboard-synthetic-" + width + "-" + lang + ".png", fullPage: true });
      await page.goto(base + "/report/" + user.id);
      await page.getByText(report.role, { exact: true }).first().waitFor();
      assert.equal(await page.locator(".rp-role").evaluate(el => getComputedStyle(el).color), "rgb(244, 241, 235)");
      assert.equal(await page.locator(".rp-toast").evaluate(el => getComputedStyle(el).visibility), "hidden");
      assert.equal(await page.locator(".rp-brand-icon img").evaluate(el => el.complete && el.naturalWidth > 0), true);
      await page.screenshot({ path: output + "/report-synthetic-" + width + "-" + lang + ".png", fullPage: true });
      assert.deepEqual(errors, []);
      await context.close();
      process.stdout.write("PASS: " + width + "px " + lang + " landing/dashboard — footer/logo, focus, overflow; synthetic legacy report theme (report remains TR).\n");
    }
  }
} finally { await browser.close(); }
