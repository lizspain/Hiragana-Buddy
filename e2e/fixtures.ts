// Shared test setup. Headless Chromium exposes the on-device speech API but
// ships without the speech engine, and calling SpeechRecognition.available()
// crashes the tab there (normal Chrome answers "unavailable"). Every test page
// gets the normal-Chrome answer unless a test installs its own fake.

import { test as base } from "@playwright/test";

export const NO_LOCAL_SPEECH = () => {
  const SR = (window as unknown as { SpeechRecognition?: { available?: unknown } }).SpeechRecognition;
  if (SR && typeof SR.available === "function") SR.available = () => Promise.resolve("unavailable");
};

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(NO_LOCAL_SPEECH);
    await use(page);
  },
});

export { expect } from "@playwright/test";

/** Merge into the stored settings (IndexedDB), then reload to pick them up. */
export async function setSettings(page: import("@playwright/test").Page, patch: Record<string, unknown>) {
  await page.evaluate(async (p) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("hiragana-buddy");
      r.onupgradeneeded = () => r.result.createObjectStore("data");
      r.onsuccess = () => res(r.result);
      r.onerror = rej;
    });
    const tx = db.transaction("data", "readwrite");
    const st = tx.objectStore("data");
    const cur = await new Promise((r) => {
      const q = st.get("settings");
      q.onsuccess = () => r(q.result);
    });
    st.put({ ...(cur as object), ...p }, "settings");
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
  }, patch);
  await page.reload();
}
