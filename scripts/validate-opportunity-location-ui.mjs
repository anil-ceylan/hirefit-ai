/* global document, innerWidth, window */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import { projectLocationPreference, validateLocationPreference } from "../lib/opportunityRadar/location/preferenceValidation.js";

const { chromium } = createRequire(import.meta.url)(process.env.HIREFIT_PLAYWRIGHT || "playwright");
const base = "http://127.0.0.1:5173";
const out = "test-results/release-20261206/location-ui";
mkdirSync(out, { recursive: true });
const env = [".env", ".env.local"].map(f => { try { return readFileSync(f, "utf8"); } catch { return ""; } }).join("\n");
const publicUrl = [...env.matchAll(/^VITE_SUPABASE_URL\s*=\s*["']?([^\s"']+)/gm)].at(-1)?.[1];
assert(publicUrl);
const storageKey = "sb-" + new URL(publicUrl).hostname.split(".")[0] + "-auth-token";
const user = { id: "00000000-0000-4000-8000-000000000001", email: "fixture@example.invalid", email_confirmed_at: "2026-01-01T00:00:00Z", user_metadata: {}, app_metadata: {}, aud: "authenticated", role: "authenticated" };
const profile = { user_id: user.id, onboarding_completed: true, basic_profile: {}, career_goals: {} };
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const width of [390, 768, 1100, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 960 }, reducedMotion: "reduce" });
    await context.addInitScript(({ user, storageKey }) => {
      localStorage.setItem(storageKey, JSON.stringify({ access_token: "fixture-token", refresh_token: "fixture-refresh", token_type: "bearer", expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, user }));
      window.__geoCalls = 0;
      Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition(ok, fail) {
        window.__geoCalls++;
        if (window.__geoDenied) fail({ code: 1 });
        else ok({ coords: { latitude: 41.0123456, longitude: 28.9876543, accuracy: 50 } });
      } } });
    }, { user, storageKey });
    let preference = null, failWrite = false;
    const writes = [], lists = [];
    await context.route("**/*", async route => {
      const req = route.request(), url = new URL(req.url());
      const json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
      if (url.pathname.startsWith("/auth/v1")) return json(user);
      if (url.pathname.startsWith("/rest/v1")) return json([]);
      if (url.pathname === "/api/career-profile") return json({ exists: true, authenticated: true, onboarding_completed: true, profile });
      if (url.pathname === "/api/opportunity-radar/location-preference") {
        if (req.method() !== "GET") {
          const body = req.postData() ? req.postDataJSON() : null;
          writes.push({ method: req.method(), body });
          if (failWrite) return json({ success: false, error: "private SQL diagnostics" }, 503);
          if (req.method() === "PUT") preference = projectLocationPreference(validateLocationPreference(body));
          if (req.method() === "PATCH") preference = { ...preference, enabled: body.enabled };
          if (req.method() === "DELETE") { preference = null; return json({ success: true, removed: true }); }
        }
        return json({ success: true, preference });
      }
      if (url.pathname === "/api/opportunity-radar") {
        lists.push(url.searchParams.get("view"));
        return json({ success: true, opportunities: [], meta: { candidates_truncated: false } });
      }
      if (url.pathname.startsWith("/api/")) return json({ success: true, plan: "free", action: null });
      return url.origin === base ? route.continue() : route.abort();
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(base + "/opportunity-radar");
    const settings = page.locator(".hf-radar-location-settings");
    await settings.getByRole("button", { name: "Şehir/bölge seç", exact: true }).click();
    assert.equal(await page.evaluate(() => window.__geoCalls), 0, "No unsolicited browser location request");
    await settings.getByRole("combobox").selectOption("hf:place:0004");
    failWrite = true;
    await settings.getByRole("button", { name: "Kaydet", exact: true }).click();
    await settings.getByRole("alert").waitFor();
    assert.equal(await settings.getByRole("combobox").inputValue(), "hf:place:0004");
    assert.equal(preference, null);
    assert.equal(await page.getByText(/private SQL/).count(), 0);
    failWrite = false;
    await settings.getByRole("button", { name: "Kaydet", exact: true }).click();
    await settings.getByRole("heading", { name: /İstanbul/ }).waitFor();
    await page.reload();
    await settings.getByRole("heading", { name: /İstanbul/ }).waitFor();
    const nearbyResponse = page.waitForResponse(r => new URL(r.url()).searchParams.get("view") === "nearby");
    await page.getByRole("button", { name: "Yakınımda", exact: true }).click();
    await nearbyResponse;
    assert(lists.includes("nearby"));
    await settings.getByRole("button", { name: "Devre dışı bırak", exact: true }).click();
    await settings.getByRole("button", { name: "Etkinleştir", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Tümü", exact: true }).getAttribute("aria-pressed"), "true");
    await settings.getByRole("button", { name: "Etkinleştir", exact: true }).click();
    await settings.getByRole("button", { name: "Düzenle", exact: true }).click();
    await settings.getByRole("button", { name: "Konumumu kullan", exact: true }).click();
    assert.equal(await page.evaluate(() => window.__geoCalls), 0);
    await page.evaluate(() => { window.__geoDenied = true; });
    await settings.getByRole("button", { name: "Tarayıcıdan konum izni iste", exact: true }).click();
    await settings.getByRole("alert").filter({ hasText: "Konum izni reddedildi" }).waitFor();
    await page.evaluate(() => { window.__geoDenied = false; });
    await settings.getByRole("button", { name: "Tarayıcıdan konum izni iste", exact: true }).click();
    await settings.getByRole("status").filter({ hasText: "Yaklaşık konum hazır" }).waitFor();
    await settings.getByRole("button", { name: "Kaydet", exact: true }).click();
    await settings.getByRole("heading", { name: "Yaklaşık konum", exact: true }).waitFor();
    assert.equal(writes.at(-1).body.approximate_latitude, 41.01);
    assert.equal(writes.at(-1).body.approximate_longitude, 28.99);
    assert.equal(JSON.stringify(writes).includes("0123456"), false);
    await settings.screenshot({ path: `${out}/location-${width}.png` });
    await settings.getByRole("button", { name: "Konum tercihini sil", exact: true }).click();
    assert.notEqual(writes.at(-1).method, "DELETE", "Confirmation is required");
    failWrite = true;
    await settings.getByRole("button", { name: "Evet, sil", exact: true }).click();
    await settings.getByRole("alert").waitFor();
    assert(preference);
    failWrite = false;
    await settings.getByRole("button", { name: "Evet, sil", exact: true }).click();
    await settings.getByRole("button", { name: "Şehir/bölge seç", exact: true }).waitFor();
    assert.equal(preference, null);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    assert.deepEqual(errors, []);
    await context.close();
    process.stdout.write(`PASS: ${width}px location manual CRUD, refresh, failed-write preservation, Nearby, explicit geolocation, denial and coarse-only payload.\n`);
  }
} finally { await browser.close(); }
