import assert from "node:assert/strict";
import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { serve } from "../scripts/serve.mjs";

const options = { headless: true };
if (process.env.JSC_BROWSER_EXECUTABLE)
  options.executablePath = process.env.JSC_BROWSER_EXECUTABLE;
if (process.env.JSC_BROWSER_ARGS_JSON)
  options.args = JSON.parse(process.env.JSC_BROWSER_ARGS_JSON);
const browser = await chromium.launch(options);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1512, height: 1000 } });
page.on("pageerror", (error) => errors.push(error.message));
let server,
  checks = 0;
function pass(name) {
  checks++;
  console.log("✓ " + name);
}
try {
  await page.goto(
    pathToFileURL(resolve("packages/builder/presets/index.html")).href,
  );
  await page.waitForFunction(
    () => document.documentElement.dataset.demoReady === "true",
  );
  await page.waitForFunction(
    () => window.demo?.calendar.getEvents().length >= 4,
  );
  assert.equal(await page.locator(".jsc-calendar").count(), 1);
  assert.ok((await page.locator(".jsc-cell").count()) >= 28);
  const monthPage = await page.evaluate(() => window.demo.calendar.getPage());
  assert.equal(monthPage.days[0], "2026-01-26");
  assert.equal(monthPage.days.at(-1), "2026-03-01");
  await page.evaluate(() => window.demo.calendar.setWeekStartsOn(2));
  await page.waitForFunction(
    () => window.demo.calendar.getPage().days[0] === "2026-01-27",
  );
  await page.evaluate(() => window.demo.calendar.setWeekStartsOn(1));
  await page.waitForFunction(
    () => window.demo.calendar.getPage().days[0] === "2026-01-26",
  );
  await page
    .getByRole("button", { name: /Comité stratégique/ })
    .first()
    .hover();
  await page.locator(".jso-tooltip").waitFor();
  assert.match(await page.locator(".jso-tooltip").innerText(), /09:00/);
  await page
    .getByRole("button", { name: /Vote du conseil/ })
    .first()
    .hover();
  await page.locator(".jso-tooltip").waitFor();
  assert.match(
    await page.locator(".jso-tooltip").innerText(),
    /9 février 2026/,
  );
  await page.mouse.move(0, 0);
  pass("Preset browser mounts the month calendar");

  assert.equal(await page.locator(".jsc-week-number").count(), 5);
  assert.equal(
    await page.locator('.jsc-week-number[data-day="2026-02-02"]').innerText(),
    "6",
  );
  await page.locator('.jsc-week-number[data-day="2026-02-02"]').click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().view === "week",
  );
  assert.equal(
    await page.evaluate(() => window.demo.calendar.getState().date),
    "2026-02-02",
  );
  await page.locator('.jsc-time-day-button[data-day="2026-02-04"]').click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().view === "day",
  );
  assert.equal(
    await page.evaluate(() => window.demo.calendar.getState().date),
    "2026-02-04",
  );
  await page.evaluate(() => window.demo.calendar.setView("month"));
  await page.locator(".jsc-cell").first().waitFor();
  await page
    .locator('.jsc-cell[data-day="2026-02-02"] .jsc-day-number')
    .click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().view === "day",
  );
  assert.equal(
    await page.evaluate(() => window.demo.calendar.getState().date),
    "2026-02-02",
  );
  await page.evaluate(() => window.demo.calendar.setView("year"));
  await page.locator(".jsc-year").waitFor();
  assert.equal(await page.locator(".jsc-year-month").count(), 12);
  assert.equal(
    await page.evaluate(() => window.demo.calendar.getPage().range.start),
    "2026-01-01",
  );
  assert.equal(
    await page
      .locator('.jsc-year-day[data-day="2026-02-02"] .jsc-year-count')
      .innerText(),
    "9",
  );
  const yearAlign = await page.evaluate(() => {
    const february = document.querySelector(
      '.jsc-year-month-title[data-day="2026-02-01"]',
    )?.parentElement;
    const weeks = [...(february?.querySelectorAll(".jsc-year-week") ?? [])].map(
      (node) => node.textContent,
    );
    const weekNumber = february?.querySelector(
      '.jsc-year-week[data-day="2026-02-02"] .jsc-year-week-number',
    );
    const busyDay = document.querySelector(
      '.jsc-year-day[data-day="2026-02-02"]',
    );
    const busy = busyDay
      ?.querySelector(".jsc-year-day-number")
      ?.getBoundingClientRect();
    const rowTop = busyDay?.getBoundingClientRect().top;
    const quiet = [...(february?.querySelectorAll(".jsc-year-day") ?? [])].find(
      (node) =>
        node.dataset.events === "0" &&
        rowTop != null &&
        Math.abs(node.getBoundingClientRect().top - rowTop) < 1,
    );
    const quietBox = quiet
      ?.querySelector(".jsc-year-day-number")
      ?.getBoundingClientRect();
    const weekBox = weekNumber?.getBoundingClientRect();
    return {
      weeks,
      sameRow: Boolean(
        busy && quietBox && Math.abs(busy.top - quietBox.top) < 1,
      ),
      weekAligned: Boolean(
        busy && weekBox && Math.abs(busy.top - weekBox.top) < 1,
      ),
      weekBold: Number(getComputedStyle(weekNumber).fontWeight) >= 700,
    };
  });
  assert.ok(yearAlign.weeks.length >= 4);
  assert.equal(yearAlign.weeks[1], "6");
  assert.equal(yearAlign.sameRow, true);
  assert.equal(yearAlign.weekAligned, true);
  assert.equal(yearAlign.weekBold, true);
  await page
    .locator(".jsc-year-month")
    .nth(1)
    .locator('.jsc-year-week[data-day="2026-02-02"]')
    .click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().view === "week",
  );
  assert.equal(
    await page.evaluate(() => window.demo.calendar.getState().date),
    "2026-02-02",
  );
  await page.evaluate(() => window.demo.calendar.setView("year"));
  await page.locator(".jsc-year").waitFor();
  await page.locator('.jsc-year-month-title[data-day="2026-02-01"]').click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().view === "month",
  );
  await page.evaluate(() => window.demo.calendar.setView("year"));
  await page.locator(".jsc-year").waitFor();
  await page.locator('.jsc-year-day[data-day="2026-02-02"]').click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().view === "day",
  );
  assert.equal(
    await page.evaluate(() => window.demo.calendar.getState().date),
    "2026-02-02",
  );
  await page.evaluate(() => window.demo.calendar.setView("month"));
  await page.locator(".jsc-month").waitFor();
  pass("Month week numbers and day cells open week and day views");
  assert.equal(
    await page.locator('.jsc-calendar input[name="search"]').count(),
    0,
  );

  await page
    .locator(".jsc-calendar")
    .getByRole("combobox", { name: "Vue" })
    .selectOption("week");
  await page.locator(".jsc-time-event").first().waitFor();
  await page
    .locator(".jsc-time-hours")
    .getByText("17:00", { exact: true })
    .scrollIntoViewIfNeeded();
  const span = await page.evaluate(() => {
    const hour = (label) =>
      [...document.querySelectorAll(".jsc-time-hours .jsc-time-label")]
        .find((node) => node.textContent === label)
        ?.getBoundingClientRect();
    const card = [...document.querySelectorAll(".jsc-time-event")].find(
      (node) => node.textContent?.includes("Conseil d’administration"),
    );
    const box = card?.getBoundingClientRect();
    const h17 = hour("17:00");
    const h18 = hour("18:00");
    const h19 = hour("19:00");
    return box && h17 && h18 && h19
      ? {
          top: box.top,
          bottom: box.bottom,
          h17: h17.top,
          h18: h18.top,
          h19: h19.top,
        }
      : null;
  });
  assert.ok(span, "17:00–18:30 board meeting is on the week grid");
  assert.ok(Math.abs(span.top - span.h17) < 8);
  assert.ok(span.bottom > span.h18 + 8);
  assert.ok(span.bottom < span.h19 - 4);
  pass("Timed events span their duration across hour rows");

  await page
    .locator(".jsc-calendar")
    .getByRole("combobox", { name: "Vue" })
    .selectOption("agenda");
  await page.waitForFunction(
    () => document.querySelectorAll(".jsc-agenda-row").length >= 4,
  );
  const agendaText = await page.locator(".jsc-agenda").innerText();
  assert.match(agendaText, /Point d’équipe/);
  assert.match(agendaText, /Entretien annuel/);
  assert.match(agendaText, /Visio investisseurs/);
  assert.match(agendaText, /Comité élargi/);
  assert.match(agendaText, /Session plénière/);
  assert.match(agendaText, /Vote du conseil/);
  assert.match(agendaText, /Vacances scolaires/);
  const multiDay = await page.evaluate(() => ({
    vote: [...document.querySelectorAll(".jsc-agenda-day")].filter((section) =>
      section.textContent?.includes("Vote du conseil"),
    ).length,
    vacances: [...document.querySelectorAll(".jsc-agenda-day")].filter(
      (section) => section.textContent?.includes("Vacances scolaires"),
    ).length,
  }));
  assert.ok(multiDay.vote > 1);
  assert.ok(multiDay.vacances > 1);
  pass(
    "Agenda lists concurrent events with identical, offset and longer hours",
  );
  const agendaColumns = await page.evaluate(() =>
    [...document.querySelectorAll(".jsc-agenda-cluster")].map((node) => ({
      columns: Number(node.dataset.columns),
      titles: [...node.querySelectorAll(".jsc-event-title")].map(
        (title) => title.textContent,
      ),
    })),
  );
  const morning = agendaColumns.find((group) =>
    group.titles.includes("Comité stratégique"),
  );
  const afternoon = agendaColumns.find((group) =>
    group.titles.includes("Session plénière"),
  );
  const evening = agendaColumns.find((group) =>
    group.titles.includes("Conseil d’administration"),
  );
  assert.equal(morning?.columns, 2);
  assert.equal(afternoon?.columns, 4);
  assert.equal(evening?.columns, 3);
  pass("Agenda overlaps use only the columns required by each time cluster");
  assert.equal(
    await page.locator('.jsc-toolbar input[name="search"]').count(),
    0,
  );
  await page
    .locator(".jsc-calendar")
    .getByRole("button", { name: "Rechercher des événements" })
    .click();
  const agendaSearch = page.locator('.jsc-toolbar input[name="search"]');
  await agendaSearch.waitFor();
  assert.equal(await page.locator(".jsc-nav").count(), 0);
  await agendaSearch.fill("Entretien");
  await page.waitForFunction(
    () => document.querySelectorAll(".jsc-agenda-row").length === 1,
  );
  assert.match(
    await page.locator(".jsc-agenda").innerText(),
    /Entretien annuel/,
  );
  await agendaSearch.fill("");
  await page.waitForFunction(
    () => document.querySelectorAll(".jsc-agenda-row").length >= 4,
  );
  await page
    .locator(".jsc-calendar")
    .getByRole("button", { name: "Fermer la recherche" })
    .click();
  await page.locator(".jsc-nav").waitFor();
  assert.equal(
    await page.locator('.jsc-toolbar input[name="search"]').count(),
    0,
  );
  pass("Agenda search icon turns the toolbar into a search field");

  await page
    .locator(".jsc-calendar")
    .getByRole("combobox", { name: "Vue" })
    .selectOption("month");
  const ag = page.getByRole("button", {
    name: "Assemblée générale ordinaire",
  });
  await ag.click();
  await page.locator(".jsc-modal").waitFor();
  assert.match(
    await page.locator(".jsc-modal").innerText(),
    /lecture seule|buffet|Assemblée/i,
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator(".jsc-modal").waitFor({ state: "detached" });
  pass("Read-only event opens an overlay dialog");

  await page
    .getByRole("button", { name: "Conseil d’administration" })
    .first()
    .click();
  await page.locator('.jsc-modal input[name="title"]').fill("Conseil édité");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.locator(".jsc-modal").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Conseil édité" }).waitFor();
  pass("Dynamic-form edit of authorized memory-backed event");

  await page.getByRole("button", { name: "Précédent", exact: true }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Actualiser", exact: true }).count(),
    0,
  );
  assert.equal(
    await page
      .locator('.jsc-toolbar [data-field-service-action="refresh"]')
      .count(),
    0,
  );
  const sync = page.getByRole("button", {
    name: "Relancer la synchronisation",
    exact: true,
  });
  await sync.waitFor();
  assert.match(await sync.inputValue(), /Dernière synchro/);
  assert.equal(
    await page.evaluate(() => {
      const footer = document.querySelector(".jsc-footer");
      const box = footer?.getBoundingClientRect();
      return Boolean(
        footer && box && box.top >= 0 && box.bottom <= window.innerHeight + 1,
      );
    }),
    true,
  );
  const before = await page.evaluate(() =>
    Math.max(
      ...[...window.demo.calendar.sources.states.values()].map(
        (state) => state.lastLoaded ?? 0,
      ),
    ),
  );
  await sync.click();
  await page.waitForFunction(
    (previous) =>
      Math.max(
        ...[...window.demo.calendar.sources.states.values()].map(
          (state) => state.lastLoaded ?? 0,
        ),
      ) > previous,
    before,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Aujourd’hui", exact: true })
      .count(),
    0,
  );
  await page.getByRole("button", { name: "Suivant", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Événement précédent", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Événement suivant", exact: true })
    .click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().date === "2026-04-15",
  );
  await page
    .getByRole("button", { name: "Événement précédent", exact: true })
    .click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().date === "2026-02-27",
  );
  await page.evaluate(() => window.demo.calendar.setDate("2026-02-02"));
  await page.waitForFunction(
    () => window.demo.calendar.getState().date === "2026-02-02",
  );
  await page
    .getByRole("button", { name: "Ajouter un événement", exact: true })
    .waitFor();
  pass("Toolbar groups the date navigator and view actions");

  assert.equal(await page.locator(".jsc-filters").count(), 0);
  await page.getByRole("button", { name: "Sources", exact: true }).click();
  await page.locator(".jsc-modal form[name='calendar-sources']").waitFor();
  assert.equal(
    await page.locator(".jsc-modal").getByText("Chargée").count(),
    0,
  );
  assert.match(
    await page.locator(".jsc-modal form[name='calendar-sources']").innerText(),
    /\d{2}\/\d{2}\/\d{4}/,
  );
  const beforeSources = await page.evaluate(
    () => window.demo.calendar.getVisibleEvents().length,
  );
  await page
    .locator(".jsc-modal")
    .getByRole("switch", { name: "Société N" })
    .uncheck();
  await page.waitForFunction(
    (count) => window.demo.calendar.getVisibleEvents().length < count,
    beforeSources,
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator(".jsc-modal").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Sources", exact: true }).click();
  await page
    .locator(".jsc-modal")
    .getByRole("switch", { name: "Société N" })
    .check();
  await page.waitForFunction(
    (count) => window.demo.calendar.getVisibleEvents().length === count,
    beforeSources,
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator(".jsc-modal").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Filtres", exact: true }).click();
  await page.locator(".jsc-modal form[name='calendar-filters']").waitFor();
  await page
    .locator(".jsc-modal")
    .getByRole("checkbox", { name: "AG", exact: true })
    .uncheck();
  await page.waitForFunction(
    (count) => window.demo.calendar.getVisibleEvents().length < count,
    beforeSources,
  );
  await page
    .locator(".jsc-modal")
    .getByRole("button", { name: "Réinitialiser", exact: true })
    .click();
  await page.waitForFunction(
    (count) => window.demo.calendar.getVisibleEvents().length === count,
    beforeSources,
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator(".jsc-modal").waitFor({ state: "detached" });
  pass("Sources and filters open as dynamic-form modals");

  await page.getByRole("button", { name: "Paramètres du calendrier" }).click();
  await page.locator(".jsc-modal").waitFor();
  await page
    .getByRole("combobox", { name: "Système calendaire" })
    .selectOption("chinese");
  await page.waitForFunction(
    () => window.demo.calendar.getState().calendarSystem === "chinese",
  );
  await page
    .getByRole("combobox", { name: "Système calendaire" })
    .selectOption("gregory");
  await page
    .locator(".jsc-modal")
    .getByRole("button", { name: /Europe\/Paris/ })
    .click();
  await page.locator("[data-timezone-search]").fill("Tokyo");
  await page.locator('[data-zone="Asia/Tokyo"]').click();
  await page.waitForFunction(
    () => window.demo.calendar.getState().timeZone === "Asia/Tokyo",
  );
  await page.evaluate(() => window.demo.calendar.setTimeZone("Europe/Paris"));
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator(".jsc-modal").waitFor({ state: "detached" });
  pass("Calendar system and geographic zone live in settings");

  await page.getByRole("button", { name: "Activate Builder" }).click();
  await page.getByRole("button", { name: "Global options" }).click();
  await page.locator("#demo-settings").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#demo-settings").waitFor({ state: "hidden" });
  pass("Shared demo settings surface is available");

  await page.goto(
    pathToFileURL(resolve("packages/builder/presets/index.html")).href +
      "#date-picker/default",
  );
  await page.waitForFunction(
    () => document.documentElement.dataset.demoReady === "true",
  );
  await page.locator(".jsc-picker").waitFor();
  await page.locator('.jsc-picker [data-day="2026-02-11"]').click();
  pass("Date picker preset selects a day");

  await page.goto(
    pathToFileURL(resolve("packages/builder/presets/index.html")).href +
      "#range-picker/default",
  );
  await page.locator(".jsc-picker").waitFor();
  await page.locator('.jsc-picker [data-day="2026-02-16"]').click();
  await page.locator('.jsc-picker [data-day="2026-02-18"]').click();
  assert.match(
    await page.locator(".jsc-picker").innerText(),
    /2026-02-16 → 2026-02-18/,
  );
  pass("Range picker preset selects an inclusive period");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    pathToFileURL(resolve("packages/builder/presets/index.html")).href,
  );
  await page.waitForFunction(
    () => document.documentElement.dataset.demoReady === "true",
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    ),
  );
  pass("Mobile page contains horizontal calendar overflow");

  server = await serve(0);
  const url = "http://127.0.0.1:" + server.address().port;
  await page.setViewportSize({ width: 1400, height: 900 });
  for (const [name, title] of [
    ["vanilla", "Assemblée générale"],
    ["esm", "Événement ES Modules"],
    ["web-component", "Événement Web Component"],
    ["react", "Événement React"],
    ["vue", "Événement Vue"],
  ]) {
    await page.goto(url + "/examples/" + name + "/index.html");
    await page.getByRole("button", { name: title }).waitFor();
    assert.equal(await page.locator(".jsc-calendar").count(), 1);
    pass("Example " + name);
  }

  await page.goto(url + "/examples/esm/native.html");
  await page.getByRole("button", { name: "Événement ES natif" }).waitFor();
  pass("Direct native ESM bundle without npm or import map");
  await page.goto(url + "/examples/vanilla/index.html");
  await page.waitForFunction(() => window.exampleCalendar);
  const race = await page.evaluate(async () => {
    const mount = document.createElement("div");
    document.body.append(mount);
    const sibling = document.createElement("span");
    sibling.textContent = "host";
    mount.append(sibling);
    const c = JsCalendar.createCalendar(mount, {
      date: "2026-02-02",
      view: "day",
      sources: [
        {
          id: "slow",
          label: "Slow",
          provider: {
            list: (q) =>
              new Promise((r) =>
                setTimeout(
                  () => r([{ id: q.start, title: q.start, start: q.start }]),
                  q.start === "2026-02-02" ? 150 : 10,
                ),
              ),
          },
        },
        {
          id: "error",
          label: "Broken",
          provider: {
            list: () => {
              throw new Error("test failure");
            },
          },
        },
      ],
    });
    await c.setDate("2026-02-03");
    await c.ready;
    const ids = c.getEvents().map((e) => e.id);
    const s = c.sources.states.get("error").status;
    c.destroy();
    return {
      ids,
      s,
      sibling: sibling.isConnected,
      root: mount.querySelector(".jsc-calendar") !== null,
    };
  });
  assert.deepEqual(race, {
    ids: ["2026-02-03"],
    s: "error",
    sibling: true,
    root: false,
  });
  pass(
    "Stale source response ignored, failing source isolated, destroy preserves host children",
  );

  assert.deepEqual(errors, []);
  console.log(`Browser checks: ${checks} passed; no uncaught page errors.`);
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
