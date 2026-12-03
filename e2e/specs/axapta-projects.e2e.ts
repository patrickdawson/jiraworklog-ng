// Axapta projects: the list in Einstellungen, the automatic assignment by Jira
// key and the project picked by hand on an entry.
import { getEntries, getSettingsRow, resetDb, seedEntries, seedSettings } from "../support/db.ts";
import { expect, page } from "../support/page.ts";

const FIX = "Fix TXR-1 Aufräumen";
const MEETING = "Meeting";

/** A finished entry of yesterday, starting at `hour:00` local time. */
function span(hour: number, minutes: number) {
  const start = new Date();
  start.setDate(start.getDate() - 1);
  start.setHours(hour, 0, 0, 0);
  const end = new Date(start.getTime() + minutes * 60_000);
  return { startedAt: start.toISOString(), endedAt: end.toISOString() };
}

function groupRow(description: string) {
  return page.getByTestId("group-row").filter({ hasText: description });
}

const TWO_PROJECTS = JSON.stringify([
  { id: "standard", name: "Standard", jiraKeys: [] },
  { id: "p2", name: "tXp IV", jiraKeys: ["TXR"] },
]);

describe("axapta projects", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("settings — a second project with a Jira key round-trips", async () => {
    await page.goto("/einstellungen");
    await page.getByRole("button", { name: "+ Projekt" }).click();
    const row = page.locator('[data-axapta-project="1"]');
    await row.getByPlaceholder(/Projektname/).fill("tXp IV");
    await row.getByLabel("Jira-Key zuordnen").selectOption("TXR");
    await expect(row.getByRole("button", { name: "TXR entfernen" })).toBeVisible();

    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByText("Einstellungen gespeichert.")).toBeVisible();

    const projects = JSON.parse((await getSettingsRow()).axaptaProjects) as {
      name: string;
      jiraKeys: string[];
    }[];
    expect(projects.map((p) => [p.name, p.jiraKeys])).toEqual([
      ["Standard", []],
      ["tXp IV", ["TXR"]],
    ]);
  });

  it("one project — entries show no project picker", async () => {
    await seedEntries([{ description: MEETING, ...span(9, 30) }]);
    await page.goto("/");
    await groupRow(MEETING).getByRole("button", { name: "Bearbeiten" }).click();
    const dialog = page.getByRole("dialog", { name: "Eintrag bearbeiten" });
    await expect(dialog.getByLabel("Beschreibung")).toHaveValue(MEETING);
    await expect(dialog.getByLabel(/^Projekt/)).toHaveCount(0);
  });

  it("entries — assigned by Jira key, or picked by hand", async () => {
    await seedSettings({ axaptaProjects: TWO_PROJECTS });
    await seedEntries([
      { description: FIX, ...span(8, 60) },
      { description: MEETING, isAllgemeines: true, category: "Projektorganisation", ...span(10, 30) },
    ]);

    await page.goto("/");
    await expect(groupRow(FIX)).toContainText("· tXp IV");
    await expect(groupRow(MEETING)).toContainText("· Standard");

    await groupRow(MEETING).getByRole("button", { name: "Bearbeiten" }).click();
    const dialog = page.getByRole("dialog", { name: "Eintrag bearbeiten" });
    const select = dialog.getByLabel(/^Projekt/);
    await expect(select).toHaveValue("");
    await select.selectOption("tXp IV");
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();

    const meeting = (await getEntries()).find((e) => e.description === MEETING)!;
    expect(meeting.projectId).toBe("p2");
    await expect(groupRow(MEETING)).toContainText("· tXp IV");
  });
});
