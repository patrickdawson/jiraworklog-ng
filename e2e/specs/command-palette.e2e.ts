// The command palette (Ctrl+P): opening it, the timer actions, changing the
// running entry and opening the Buchen dialogs from another page.
import { browser } from "@wdio/globals";
import { Key } from "webdriverio";
import { getEntries, resetDb, seedEntries, seedSettings } from "../support/db.ts";
import { expect, page } from "../support/page.ts";

const DOKU = "Doku TXR-2 Text";
const LAUFEND = "Laufend TXR-9 Text";

/** A finished entry of yesterday, starting at `hour:00` local time. */
function yesterday(hour: number, minutes: number) {
  const start = new Date();
  start.setDate(start.getDate() - 1);
  start.setHours(hour, 0, 0, 0);
  const end = new Date(start.getTime() + minutes * 60_000);
  return { startedAt: start.toISOString(), endedAt: end.toISOString() };
}

/** Started two hours ago, so stopping it is never discarded as too short. */
const runningSince2h = () => ({ startedAt: new Date(Date.now() - 2 * 3_600_000).toISOString() });

const palette = () => page.getByRole("dialog", { name: "Befehlspalette" });
const paletteInput = () => palette().getByRole("combobox");
const option = (name: string | RegExp) => palette().getByRole("option", { name });
const timerInput = () => page.getByPlaceholder(/Woran arbeitest du/);

async function openPalette() {
  await browser.keys([Key.Ctrl, "p"]);
  await expect(palette()).toBeVisible();
}

async function runningRow() {
  return (await getEntries()).find((r) => r.endedAt === null);
}

describe("command palette", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("palette — Ctrl+P opens it, Escape closes it", async () => {
    const mark = page.consoleMark();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Buchen", level: 1 })).toBeVisible();

    await openPalette();
    await expect(paletteInput()).toBeFocused();
    await paletteInput().press("Escape");
    await expect(palette()).toBeHidden();

    // Ctrl+P again closes an open palette.
    await openPalette();
    await browser.keys([Key.Ctrl, "p"]);
    await expect(palette()).toBeHidden();

    expect(await page.consoleErrorsSince(mark), "unexpected console/page errors").toEqual([]);
  });

  it("palette — typed text starts a timer, from any page", async () => {
    await page.goto("/kalender");
    await expect(page.getByRole("heading", { name: "Kalender", level: 1 })).toBeVisible();

    await openPalette();
    await paletteInput().fill("Neu TXR-7 Text");
    await expect(option(/Timer starten: „Neu TXR-7 Text“/)).toBeVisible();
    await paletteInput().press("Enter");

    await expect(palette()).toBeHidden();
    await expect.poll(async () => (await runningRow())?.description).toBe("Neu TXR-7 Text");
    await expect(page.getByText("Gestartet: Neu TXR-7 Text")).toBeVisible();
  });

  it("palette — a recent entry is found by its issue key; stop ends it", async () => {
    await seedEntries([{ description: DOKU, ...yesterday(10, 30) }]);
    await page.goto("/");

    await openPalette();
    await paletteInput().fill("TXR-2");
    await option(/^Doku TXR-2 Text/).click();
    await expect.poll(async () => (await runningRow())?.description).toBe(DOKU);
    await expect(timerInput()).toHaveValue(DOKU);

    await openPalette();
    await paletteInput().fill("stoppen");
    await option(/Timer stoppen/).click();
    await expect.poll(async () => (await runningRow())?.description).toBe(undefined);
    // Stopped right after starting: too short, so the entry is dropped.
    await expect(page.getByText(/Eintrag verworfen/).first()).toBeVisible();
  });

  it("palette — resume continues the last entry", async () => {
    await seedEntries([{ description: DOKU, ...yesterday(10, 30) }]);
    await page.goto("/");

    await openPalette();
    await option(/Letzten Eintrag fortsetzen/).click();
    await expect.poll(async () => (await runningRow())?.description).toBe(DOKU);
  });

  it("palette — changes the running description, and the timer card follows", async () => {
    await seedEntries([{ description: LAUFEND, ...runningSince2h() }]);
    await page.goto("/");
    await expect(timerInput()).toHaveValue(LAUFEND);

    await openPalette();
    await option("Beschreibung ändern…").click();
    await expect(paletteInput()).toHaveValue(LAUFEND);
    await paletteInput().fill("Geändert TXR-9 Neu");
    await paletteInput().press("Enter");

    await expect.poll(async () => (await runningRow())?.description).toBe("Geändert TXR-9 Neu");
    await expect(timerInput()).toHaveValue("Geändert TXR-9 Neu");
  });

  it("palette — Escape in a second step goes back to the list", async () => {
    await seedEntries([{ description: LAUFEND, ...runningSince2h() }]);
    await page.goto("/");

    await openPalette();
    await option("Beschreibung ändern…").click();
    await paletteInput().press("Escape");
    await expect(option("Beschreibung ändern…")).toBeVisible();
    expect((await runningRow())?.description).toBe(LAUFEND);
  });

  it("palette — marks the running entry Allgemein and picks its category", async () => {
    await seedEntries([{ description: "Meeting", ...runningSince2h() }]);
    await page.goto("/");

    await openPalette();
    await option("Als Allgemein speichern").click();
    await expect.poll(async () => (await runningRow())?.isAllgemeines).toBe(true);

    await openPalette();
    await option("Kategorie ändern…").click();
    await option("QA").click();
    await expect.poll(async () => (await runningRow())?.category).toBe("QA");
  });

  it("palette — picks the running entry's project", async () => {
    await seedSettings({
      axaptaProjects: JSON.stringify([
        { id: "standard", name: "Standard", jiraKeys: [] },
        { id: "p2", name: "tXp IV", jiraKeys: [] },
      ]),
    });
    await seedEntries([{ description: LAUFEND, ...runningSince2h() }]);
    await page.goto("/");

    await openPalette();
    await option("Projekt ändern…").click();
    await option("tXp IV").click();
    await expect.poll(async () => (await runningRow())?.projectId).toBe("p2");
  });

  it("palette — opens the manual entry dialog from another page", async () => {
    await page.goto("/kalender");
    await expect(page.getByRole("heading", { name: "Kalender", level: 1 })).toBeVisible();

    await openPalette();
    await option("Eintrag anlegen…").click();

    await expect(page.getByRole("heading", { name: "Buchen", level: 1 })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Eintrag manuell anlegen" })).toBeVisible();
  });

  it("palette — unsaved settings still ask before leaving", async () => {
    await page.goto("/einstellungen");
    await page.getByLabel("Jira-URL").fill("https://unsaved.atlassian.net");

    await openPalette();
    await option("Eintrag anlegen…").click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Verwerfen" }).click();

    await expect(page.getByRole("dialog", { name: "Eintrag manuell anlegen" })).toBeVisible();
  });
});
