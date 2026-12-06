import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { runInNewContext } from "node:vm";

// Isolated storage doubles only: never initialize a real Supabase client.
const fixture = { mode: "ok", uploads: 0, signs: 0 };
globalThis.__cvStorageFixture = fixture;
const hooks = registerHooks({ resolve(specifier, context, next) {
  if (specifier !== "@supabase/supabase-js") return next(specifier, context);
  return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(`
    export function createClient() { return { storage: { from(bucket) {
      if (bucket !== 'career-cvs') throw new Error('Unexpected bucket');
      const f = globalThis.__cvStorageFixture;
      return {
        async upload(path) {
          f.uploads++; f.path = path;
          if (f.mode === 'throw') throw new Error('private provider detail');
          return { error: f.mode === 'upload' ? new Error('private provider detail') : null };
        },
        async createSignedUrl() {
          f.signs++;
          return { data: f.mode === 'empty' ? {} : { signedUrl: 'https://storage.fixture.invalid/signed' },
            error: f.mode === 'sign' ? new Error('private provider detail') : null };
        }
      };
    } } }; }
  `) };
} });
const priorUrl = process.env.VITE_SUPABASE_URL;
const priorKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
try {
  const { uploadUserCv } = await import("../lib/careerOnboarding/cvStorage.js");
  delete process.env.VITE_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  await assert.rejects(uploadUserCv("owner", Buffer.from("synthetic"), "cv.pdf", "application/pdf"), /^Error: CV upload unavailable$/);
  assert.equal(fixture.uploads, 0);
  process.env.VITE_SUPABASE_URL = "https://storage.fixture.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "isolated-test-not-a-credential";
  for (const mode of ["upload", "sign", "empty", "throw"]) {
    fixture.mode = mode;
    await assert.rejects(uploadUserCv("owner", Buffer.from("synthetic"), "cv.pdf", "application/pdf"), /^Error: CV upload unavailable$/);
  }
  fixture.mode = "ok";
  const saved = await uploadUserCv("owner", Buffer.from("synthetic"), "cv.pdf", "application/pdf");
  assert.equal(saved.mock, false);
  assert.equal(saved.url, "https://storage.fixture.invalid/signed");
  assert.match(saved.path, /^owner\/cv-\d+-cv\.pdf$/);
  const before = fixture.uploads;
  await assert.rejects(uploadUserCv(null, Buffer.from("synthetic"), "cv.pdf", "application/pdf"));
  assert.equal(fixture.uploads, before);

  // Execute the actual component event handler, covering its state transitions.
  const source = readFileSync("src/components/onboarding/HFCvSection.jsx", "utf8");
  const start = source.indexOf("  const uploadFile = async (file) => {");
  const end = source.indexOf("\n  const onFileInput", start);
  assert(start >= 0 && end > start);
  for (const tr of [true, false]) for (const result of [
    { success: true, fileUrl: saved.url, fileName: "cv.pdf" },
    { success: false, error: "storage unavailable" },
    { success: true, mock: true, fileUrl: null },
    { success: true, fileUrl: null },
    null,
  ]) {
    const state = {}, file = { name: "cv.pdf", type: "application/pdf", size: 100 };
    const handler = runInNewContext(source.slice(start, end) + ";uploadFile", {
      MAX_BYTES: 8 * 1024 * 1024, tr,
      getApiAuthHeaders: () => ({}),
      uploadOnboardingCv: async () => { if (!result) throw new Error("network"); return result; },
      patchCv: patch => Object.assign(state, patch),
      onCvFileSelected: selected => { state.selected = selected; },
      setUploadStatus: value => { state.status = value; },
      setUploadStage: value => { state.stage = value; },
      setUploadNotice: value => { state.notice = value; },
    });
    await handler(file);
    const success = Boolean(result?.success && result?.fileUrl && !result?.mock);
    assert.equal(state.cvUploaded, success);
    assert.equal(state.status, success ? "done" : "error");
    assert.equal(state.stage, success ? "recorded" : "selected");
    assert.equal(state.selected, file, "Keep local selection available for retry/analysis");
    if (!success) {
      assert.equal(state.cvFileUrl, null);
      assert.match(state.notice, tr ? /sunucuya kaydedilemedi/ : /could not be saved/);
    }
  }
  process.stdout.write("PASS: CV storage fails closed; no mock success; upload/sign/network failures remain visible; TR/EN retry preserves selection.\n");
} finally {
  if (priorUrl === undefined) delete process.env.VITE_SUPABASE_URL; else process.env.VITE_SUPABASE_URL = priorUrl;
  if (priorKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = priorKey;
  hooks.deregister();
  delete globalThis.__cvStorageFixture;
}
