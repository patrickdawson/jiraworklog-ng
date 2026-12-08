// Port of tests/e2e/ticket-time.spec.ts.
import { MOCK_JIRA_URL, resetDb, seedEntries, seedSettings } from "../support/db.ts";
import { expect, page } from "../support/page.ts";

/**
 * "Zeit pro Ticket" on the Auswertung: tickets and Allgemeines in separate
 * sections, an expandable "Rest" bar, the entries behind a bar, and issue keys
 * that link to Jira.
 */

/** Local wall-clock time on 2026-09-14 + `day`, as ISO. */
const at = (day: number, h: number, m = 0) => new Date(2026, 8, 14 + day, h, m).toISOString();

const WEEK = "/auswertung?range=week&anchor=2026-09-15";

describe("ticket time", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("ticket time — sections, drilldown and Jira link", async () => {
    await seedEntries([
      { description: "Fix TEST-1 a", startedAt: at(1, 9), endedAt: at(1, 10) },
      { description: "Fix TEST-1 b", startedAt: at(2, 9), endedAt: at(2, 10) },
      {
        description: "Krank",
        isAllgemeines: true,
        category: "Projektorganisation",
        startedAt: at(1, 10),
        endedAt: at(1, 11),
      },
    ]);

    await page.goto(WEEK);
    const tickets = page.getByRole("region", { name: "Tickets" });
    const general = page.getByRole("region", { name: "Allgemeines" });
    await expect(tickets.getByTestId("group-bar")).toHaveCount(1);
    await expect(general.getByTestId("group-bar")).toHaveCount(1);
    // Shares stay relative to the whole range: 2 of 3 hours.
    await expect(tickets.getByTestId("group-bar-percent")).toHaveText("67 %");
    await expect(general.getByTestId("group-bar-percent")).toHaveText("33 %");

    const link = tickets.getByRole("link", { name: "TEST-1" });
    await expect(link).toHaveAttribute("href", `${MOCK_JIRA_URL}/browse/TEST-1`);
    await expect(link).toHaveAttribute("target", "_blank");

    const toggle = page.getByRole("button", { name: "Einträge zu TEST-1 anzeigen" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const entries = tickets.getByTestId("group-entry");
    await expect(entries).toHaveCount(2);
    await expect(entries.first()).toContainText("Fix TEST-1 b");
    await expect(entries.first()).toContainText("09:00–10:00");
    await expect(general.getByTestId("group-entry")).toHaveCount(0);

    await toggle.click();
    await expect(entries).toHaveCount(0);
  });

  it("ticket time — one block per Axapta project", async () => {
    await seedSettings({
      axaptaProjects: JSON.stringify([
        { id: "standard", name: "Standard", jiraKeys: [] },
        { id: "p2", name: "tXp IV", jiraKeys: ["DEMO"] },
      ]),
    });
    await seedEntries([
      { description: "Fix TEST-1 a", startedAt: at(1, 9), endedAt: at(1, 10) },
      { description: "Fix DEMO-2", startedAt: at(1, 10), endedAt: at(1, 11) },
      // Picked by hand: the same ticket gets a bar in the other project too.
      { description: "Fix TEST-1 b", projectId: "p2", startedAt: at(2, 9), endedAt: at(2, 9, 30) },
      {
        description: "Meeting",
        isAllgemeines: true,
        category: "Projektorganisation",
        startedAt: at(2, 10),
        endedAt: at(2, 10, 30),
      },
    ]);

    await page.goto(WEEK);
    const blocks = page.getByTestId("project-block");
    await expect(blocks).toHaveCount(2);
    const standard = page.getByRole("region", { name: "Standard" });
    const p2 = page.getByRole("region", { name: "tXp IV" });
    await expect(blocks.first()).toHaveAttribute("aria-label", "Standard");
    await expect(standard.getByRole("region", { name: "Tickets" }).getByTestId("group-bar")).toHaveText(/TEST-1/);
    await expect(standard.getByRole("region", { name: "Allgemeines" }).getByTestId("group-bar")).toHaveCount(1);
    await expect(p2.getByTestId("group-bar")).toHaveCount(2);
    await expect(p2.getByRole("region", { name: "Allgemeines" })).toHaveCount(0);
    // Shares stay relative to the whole range: 30 of 180 minutes.
    await expect(
      p2.getByTestId("group-bar").filter({ hasText: "TEST-1" }).getByTestId("group-bar-percent"),
    ).toHaveText("17 %");

    await p2.getByRole("button", { name: "Einträge zu TEST-1 anzeigen" }).click();
    await expect(p2.getByTestId("group-entry")).toHaveCount(1);
    await expect(p2.getByTestId("group-entry")).toContainText("Fix TEST-1 b");
  });

  it("ticket time — the Rest bar opens the remaining tickets", async () => {
    // 14 tickets with distinct durations, so the order is fixed.
    await seedEntries(
      Array.from({ length: 14 }, (_, i) => ({
        description: `Work TEST-${i + 1}`,
        startedAt: at(1, 0, 0),
        endedAt: at(1, 0, 60 + (14 - i) * 5),
      })),
    );

    await page.goto(WEEK);
    const tickets = page.getByRole("region", { name: "Tickets" });
    await expect(tickets.getByTestId("group-bar")).toHaveCount(12);
    await page.getByRole("button", { name: "Rest (2) aufklappen" }).click();
    await expect(tickets.getByTestId("group-bar")).toHaveCount(14);
    await expect(tickets.getByTestId("group-bar-rest")).toHaveCount(0);

    await page.getByRole("button", { name: "Weniger anzeigen" }).click();
    await expect(tickets.getByTestId("group-bar")).toHaveCount(12);
  });

  it("ticket time — a bar's entries load in pages of 20", async () => {
    // 45 ten-minute entries on one ticket, spread over two days.
    await seedEntries(
      Array.from({ length: 45 }, (_, i) => ({
        description: `Work TEST-1 #${i + 1}`,
        startedAt: at(1 + (i % 2), 6, i * 10),
        endedAt: at(1 + (i % 2), 6, i * 10 + 10),
      })),
    );

    await page.goto(WEEK);
    await page.getByRole("button", { name: "Einträge zu TEST-1 anzeigen" }).click();
    const entries = page.getByTestId("group-entry");
    const count = page.getByTestId("group-entries-count");
    const more = page.getByRole("button", { name: "Weitere laden" });

    await expect(entries).toHaveCount(20);
    await expect(count).toHaveText("20 von 45 Einträgen");
    await more.click();
    await expect(entries).toHaveCount(40);
    await expect(count).toHaveText("40 von 45 Einträgen");
    await more.click();
    await expect(entries).toHaveCount(45);
    await expect(more).toHaveCount(0);
  });

  it("issue keys on the Buchen page link to Jira", async () => {
    await seedEntries([{ description: "Fix TEST-1 a", startedAt: at(1, 9), endedAt: at(1, 10) }]);

    await page.goto("/?days=all");
    await expect(
      page.getByTestId("group-row").getByRole("link", { name: "TEST-1" }),
    ).toHaveAttribute("href", `${MOCK_JIRA_URL}/browse/TEST-1`);
  });
});
