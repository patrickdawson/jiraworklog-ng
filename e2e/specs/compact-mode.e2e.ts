// The compact mode: a small window with only the timer and the last entries,
// turned on and off from the command palette, the shortcut and the button.
import { browser } from "@wdio/globals";
import { Key } from "webdriverio";
import { getEntries, resetDb, seedEntries, seedSettings } from "../support/db.ts";
import { expect, page } from "../support/page.ts";

/** A finished entry `daysAgo` days back, starting at `hour:00` local time. */
function span(daysAgo: number, hour: number) {
  const start = new Date();
  start.setDate(start.getDate() - daysAgo);
  start.setHours(hour, 0, 0, 0);
  const end = new Date(start.getTime() + 30 * 60_000);
  return { startedAt: start.toISOString(), endedAt: end.toISOString() };
}

/** Seven distinct recent entries; the newest is "Arbeit 1". */
const SEED = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
  description: `Arbeit ${n} TXR-${n} Text`,
  ...span(1, 17 - n),
}));

const heading = () => page.getByRole("heading", { name: "Buchen", level: 1 });
const recentsList = () => page.getByText("Zuletzt verwendet");
const recentRow = (text: RegExp) =>
  page.getByTitle("Mit gleicher Beschreibung neu starten").filter({ hasText: text });

async function compactOn(): Promise<boolean> {
  return (await browser.execute(
    String.raw`return window.__TAURI_INTERNALS__.invoke("get_compact_mode");`,
  )) as boolean;
}

async function fullscreen(): Promise<boolean | null> {
  return (await page.appReport()).fullscreen;
}

async function runningRow() {
  return (await getEntries()).find((r) => r.endedAt === null);
}

describe("compact mode", () => {
  beforeEach(async () => {
    await resetDb();
    await seedEntries(SEED);
  });

  // The mode is stored next to the test database: never leave it on.
  afterEach(async () => {
    if (await compactOn()) await page.menuClick("compact");
    await expect.poll(compactOn).toBe(false);
    if (await fullscreen()) await page.menuClick("fullscreen");
    await expect.poll(fullscreen).toBe(false);
  });

  it("compact — palette turns it on: timer and five recents, smaller window", async () => {
    const mark = page.consoleMark();
    await page.goto("/");
    await expect(heading()).toBeVisible();
    const before = await page.viewportSize();

    await browser.keys([Key.Ctrl, "p"]);
    const palette = page.getByRole("dialog", { name: "Befehlspalette" });
    await palette.getByRole("combobox").fill("kompakt");
    await palette.getByRole("combobox").press("Enter");

    await expect(recentsList()).toBeVisible();
    await expect(heading()).toBeHidden();
    await expect(page.getByRole("link", { name: "Kalender" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Timer starten" })).toBeVisible();
    for (const n of [1, 2, 3, 4, 5]) {
      await expect(recentRow(new RegExp(`Arbeit ${n} TXR`))).toBeVisible();
    }
    await expect(recentRow(/Arbeit 6 TXR/)).toBeHidden();

    await expect
      .poll(async () => (await page.viewportSize()).width)
      .toBeLessThan(before.width / 2);

    expect(await page.consoleErrorsSince(mark), "unexpected console/page errors").toEqual([]);
  });

  it("compact — a recent entry starts the timer; Ctrl+Shift+K goes back", async () => {
    await page.goto("/");
    await expect(heading()).toBeVisible();
    await browser.keys([Key.Ctrl, Key.Shift, "k"]);
    await expect(recentsList()).toBeVisible();

    await recentRow(/Arbeit 3 TXR/).click();
    await expect.poll(async () => (await runningRow())?.description).toBe("Arbeit 3 TXR-3 Text");
    await expect(page.getByRole("button", { name: "Timer stoppen" })).toBeVisible();

    await browser.keys([Key.Ctrl, Key.Shift, "k"]);
    await expect(heading()).toBeVisible();
    await expect.poll(compactOn).toBe(false);
  });

  it("compact — shows today's total next to the daily target", async () => {
    await seedEntries([{ description: "Heute TXR-9 Text", ...span(0, 8) }]);
    await page.goto("/");
    await page.menuClick("compact");
    await expect(recentsList()).toBeVisible();

    await expect(page.getByText(/^Heute 00:30 von \d\d:\d\d$/)).toBeVisible();
  });

  it("compact — the button returns to the full window", async () => {
    await page.goto("/");
    await page.menuClick("compact");
    await expect(recentsList()).toBeVisible();

    await page.getByRole("button", { name: "Volle Ansicht" }).click();
    await expect(heading()).toBeVisible();
  });

  it("compact — leaving twice stays in the full window", async () => {
    await page.goto("/");
    await page.menuClick("compact");
    await expect(recentsList()).toBeVisible();

    // A double-click on "Volle Ansicht" sends two leaves before the view goes.
    await browser.execute(String.raw`
      const invoke = window.__TAURI_INTERNALS__.invoke;
      return Promise.all([invoke("leave_compact_mode"), invoke("leave_compact_mode")]);
    `);
    await expect(heading()).toBeVisible();
    expect(await compactOn()).toBe(false);
  });

  it("compact — F11 does nothing; a fullscreen window comes back fullscreen", async () => {
    await page.goto("/");
    await page.menuClick("fullscreen");
    await expect.poll(fullscreen).toBe(true);

    await page.menuClick("compact");
    await expect(recentsList()).toBeVisible();
    await expect.poll(fullscreen).toBe(false);

    await page.menuClick("fullscreen");
    await browser.pause(500);
    expect(await fullscreen()).toBe(false);

    await page.menuClick("compact");
    await expect(heading()).toBeVisible();
    await expect.poll(fullscreen).toBe(true);
  });

  it("compact — counts a timer running today into today's total", async () => {
    await seedSettings({ autoPauseEnabled: false, breaks: "[]" });
    await seedEntries([
      {
        description: "Läuft",
        startedAt: new Date(Date.now() - 20 * 60_000).toISOString(),
        endedAt: null,
      },
    ]);
    await page.goto("/");
    await page.menuClick("compact");
    await expect(recentsList()).toBeVisible();

    await expect(page.getByText(/^Heute 00:20 von \d\d:\d\d$/)).toBeVisible();
    await page.fastForward(60_000);
    await expect(page.getByText(/^Heute 00:21 von \d\d:\d\d$/)).toBeVisible();
  });

  it("compact — a small window scrolls as a whole; the list keeps 96 px", async () => {
    // A running timer adds the "Gestartet" row, so the minimum window overflows.
    await seedEntries([
      { description: "Läuft", startedAt: new Date().toISOString(), endedAt: null },
    ]);
    await page.goto("/");
    await page.menuClick("compact");
    await expect(recentsList()).toBeVisible();
    await page.setViewportSize({ width: 360, height: 260 });

    const layout = (await browser.execute(String.raw`
      const main = document.querySelector("main");
      const button = document.querySelector('button[aria-label="Volle Ansicht"]');
      return {
        mainScrolls: main.scrollHeight > main.clientHeight,
        pageScrolls: document.documentElement.scrollHeight > innerHeight,
        buttonInView: button.getBoundingClientRect().bottom <= innerHeight,
        listHeight: main.querySelector("section ul").getBoundingClientRect().height,
        buttonHeight: button.getBoundingClientRect().height,
        fieldHeight: main.querySelector('[role="combobox"]').getBoundingClientRect().height,
      };
    `)) as {
      mainScrolls: boolean;
      pageScrolls: boolean;
      buttonInView: boolean;
      listHeight: number;
      buttonHeight: number;
      fieldHeight: number;
    };
    expect(layout).toMatchObject({ mainScrolls: true, pageScrolls: false, buttonInView: true });
    expect(layout.listHeight).toBeGreaterThanOrEqual(96);
    expect(layout.buttonHeight, "4 px spacing step: h-8 is 32 px").toBe(32);
    expect(layout.fieldHeight).toBe(40);
  });
});
