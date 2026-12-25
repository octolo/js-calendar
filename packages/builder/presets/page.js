import {
  createClassicDocument,
  ensureFrameworkPreview,
  initializePresetPage as mountPresetPage,
  initializeSourceSwitch as bindSourceSwitch,
  isRecord,
  validatePresetRecords,
} from "@octolo/js-builder";
import { destroyForm, readForm, renderForm } from "@octolo/js-dynamic-form";
import { createPickerTrigger } from "@octolo/js-calendar-pickers";

export const calendarDemoCodeSources = [
  {
    id: "js",
    label: "JavaScript",
    panelId: "demo-js-panel",
    codeId: "demo-code",
  },
  {
    id: "html",
    label: "HTML",
    panelId: "demo-html-panel",
    codeId: "demo-html",
  },
];

function frameworkPreviewApi(framework) {
  return framework === "react"
    ? globalThis.JSCalendarReactPreview
    : globalThis.JSCalendarVuePreview;
}

async function ensureCalendarPreview(framework) {
  await ensureFrameworkPreview({
    framework,
    previewApi: frameworkPreviewApi,
    bundleUrl: (name) =>
      new URL(`../browser/js-calendar-${name}-preview.js`, document.baseURI)
        .href,
  });
}

export function validatePresets(value) {
  return validatePresetRecords(
    value,
    (preset) => typeof preset.kind === "string" && isRecord(preset.config),
  );
}

function appearanceFrom(options) {
  return {
    theme: options.theme,
    size: options.size,
    colorScheme: options.colorScheme,
    ...(options.radius ? { radius: options.radius } : {}),
    ...(options.borderWidth ? { borderWidth: options.borderWidth } : {}),
    ...(options.primaryColor ? { themeColor: options.primaryColor } : {}),
    ...(options.secondaryColor
      ? { themeTextColor: options.secondaryColor }
      : {}),
  };
}

function calendarConfig(preset, builderConfig, options) {
  const config = structuredClone(builderConfig ?? preset.config);
  delete config.demoSources;
  return {
    ...config,
    appearance: appearanceFrom(options),
    showToolbar: options.showToolbar && config.showToolbar !== false,
    showFilters: options.showFilters && config.showFilters !== false,
    allowCreate: options.allowCreate && config.allowCreate !== false,
    weekStartsOn:
      config.weekStartsOn === undefined || config.weekStartsOn === ""
        ? 1
        : Number(config.weekStartsOn),
  };
}

function pickerConfig(preset, builderConfig, options) {
  const config = structuredClone(builderConfig ?? preset.config);
  return {
    ...config,
    appearance: appearanceFrom(options),
    isDisabled: Array.isArray(config.disabledDays)
      ? (day) => config.disabledDays.includes(day)
      : undefined,
  };
}

function classicDocument(script, title) {
  return createClassicDocument({
    title,
    stylesheets: [
      "./packages/core/dist/full.css",
      "./packages/pickers/dist/full.css",
    ],
    scripts: [
      "./packages/core/browser/js-calendar.js",
      "./packages/pickers/browser/js-calendar-pickers.js",
    ],
    inlineScript: script,
  });
}

function createFrameworkCode(framework, preset, config) {
  const json = JSON.stringify(config, null, 2);
  if (framework === "vanilla-classic") {
    if (preset.kind === "calendar") {
      return classicDocument(
        `const config = ${json};\nJsCalendar.createCalendar(document.querySelector("#app"), config);`,
        preset.title,
      );
    }
    const factory =
      preset.kind === "range-picker"
        ? config.popover
          ? "createDateRangePopover"
          : "createDateRangePicker"
        : config.popover
          ? "createDatePopover"
          : "createDatePicker";
    return classicDocument(
      `const config = ${json};\nconst host = document.querySelector("#app");\n` +
        (config.popover
          ? `const trigger = JsCalendarPickers.createPickerTrigger(host, config.appearance || {}, ${
              preset.kind === "range-picker" ? '"Période"' : '"Date"'
            });\nJsCalendarPickers.${factory}(trigger.element, config);`
          : `JsCalendarPickers.${factory}(host, config);`),
      preset.title,
    );
  }
  if (framework === "react") {
    const component =
      preset.kind === "calendar"
        ? "JsCalendar"
        : preset.kind === "range-picker"
          ? "JsDateRangePicker"
          : "JsDatePicker";
    return [
      `import { ${component} } from "@octolo/js-calendar-react";`,
      'import "@octolo/js-calendar/style.css";',
      'import "@octolo/js-calendar-pickers/style.css";',
      'import { createRoot } from "react-dom/client";',
      "",
      `const config = ${json};`,
      "",
      `createRoot(document.querySelector("#app")).render(<${component} ${
        preset.kind === "calendar" ? "config={config}" : "config={config}"
      } />);`,
    ].join("\n");
  }
  if (framework === "vue") {
    const component =
      preset.kind === "calendar"
        ? "JsCalendar"
        : preset.kind === "range-picker"
          ? "JsDateRangePicker"
          : "JsDatePicker";
    return [
      'import { createApp } from "vue";',
      `import { ${component} } from "@octolo/js-calendar-vue";`,
      'import "@octolo/js-calendar/style.css";',
      'import "@octolo/js-calendar-pickers/style.css";',
      "",
      `const config = ${json};`,
      "",
      "createApp({",
      `  components: { ${component} },`,
      `  template: \`<${component} :config="config" />\`,`,
      "  data: () => ({ config })",
      '}).mount("#app");',
    ].join("\n");
  }
  if (preset.kind === "calendar") {
    return [
      'import { createCalendar } from "@octolo/js-calendar";',
      'import "@octolo/js-calendar/style.css";',
      "",
      `const config = ${json};`,
      "",
      'const calendar = createCalendar(document.querySelector("#app"), config);',
    ].join("\n");
  }
  const factory =
    preset.kind === "range-picker"
      ? config.popover
        ? "createDateRangePopover"
        : "createDateRangePicker"
      : config.popover
        ? "createDatePopover"
        : "createDatePicker";
  return [
    config.popover
      ? `import { ${factory}, createPickerTrigger } from "@octolo/js-calendar-pickers";`
      : `import { ${factory} } from "@octolo/js-calendar-pickers";`,
    'import "@octolo/js-calendar-pickers/style.css";',
    "",
    `const config = ${json};`,
    "",
    config.popover
      ? `const trigger = createPickerTrigger(document.querySelector("#app"), config.appearance ?? {}, ${
          preset.kind === "range-picker" ? '"Période"' : '"Date"'
        });\n${factory}(trigger.element, config);`
      : `${factory}(document.querySelector("#app"), config);`,
  ].join("\n");
}

function initializeSourceSwitch(panel) {
  bindSourceSwitch(panel, calendarDemoCodeSources, () => {});
}

function storageKey(id) {
  return `jsc-demo-preset:${id}`;
}

function builderFields(preset, config) {
  if (preset.kind !== "calendar") {
    return [
      {
        type: "field",
        inputType: "date",
        name: "date",
        label: "Date",
        value: config.date ?? "2026-02-02",
      },
      {
        type: "field",
        inputType: "select",
        name: "calendarSystem",
        label: "Calendar system",
        value: config.calendarSystem ?? "gregory",
        options: [
          {
            value: "gregory",
            label: "Gregorian",
            selected: (config.calendarSystem ?? "gregory") === "gregory",
          },
          {
            value: "islamic-umalqura",
            label: "Islamic",
            selected: config.calendarSystem === "islamic-umalqura",
          },
          {
            value: "chinese",
            label: "Chinese",
            selected: config.calendarSystem === "chinese",
          },
          {
            value: "hebrew",
            label: "Hebrew",
            selected: config.calendarSystem === "hebrew",
          },
        ],
      },
    ];
  }
  return [
    {
      type: "field",
      inputType: "select",
      name: "view",
      label: "View",
      value: config.view ?? "month",
      options: ["year", "month", "week", "day", "agenda"].map((value) => ({
        value,
        label: value,
        selected: (config.view ?? "month") === value,
      })),
    },
    {
      type: "field",
      inputType: "date",
      name: "date",
      label: "Date",
      value: config.date ?? "2026-02-02",
    },
    {
      type: "field",
      inputType: "text",
      name: "locale",
      label: "Locale",
      value: config.locale ?? "fr-FR",
    },
    {
      type: "field",
      inputType: "text",
      name: "timeZone",
      label: "Time zone",
      value: config.timeZone ?? "Europe/Paris",
    },
    {
      type: "field",
      inputType: "select",
      name: "calendarSystem",
      label: "Calendar system",
      value: config.calendarSystem ?? "gregory",
      options: [
        "gregory",
        "islamic-umalqura",
        "chinese",
        "hebrew",
        "persian",
      ].map((value) => ({
        value,
        label: value,
        selected: (config.calendarSystem ?? "gregory") === value,
      })),
    },
    {
      type: "field",
      inputType: "select",
      name: "weekStartsOn",
      label: "Week starts on",
      value: String(config.weekStartsOn ?? 1),
      options: [
        ["1", "Monday"],
        ["2", "Tuesday"],
        ["3", "Wednesday"],
        ["4", "Thursday"],
        ["5", "Friday"],
        ["6", "Saturday"],
        ["0", "Sunday"],
      ].map(([value, label]) => ({
        value,
        label,
        selected: String(config.weekStartsOn ?? 1) === value,
      })),
    },
  ];
}

export function initializePresetPage(demoShell, presets) {
  const components = globalThis.JSCalendarComponentCatalog;
  const presetsByComponent = new Map(
    components.map((component) => [
      component.id,
      presets.filter((preset) => preset.kind === component.id),
    ]),
  );
  let builderForm;
  let frameworkPreview;
  let playground;
  let currentPreset;
  let currentConfig;
  let refreshPlayground = () => {};

  function disposePlayground(rendererRoot) {
    frameworkPreview?.destroy();
    frameworkPreview = undefined;
    playground?.destroy?.();
    playground = undefined;
    rendererRoot.replaceChildren();
  }

  function mountVanilla(rendererRoot, preset, options) {
    const host = document.createElement("div");
    host.dataset.preview = "";
    rendererRoot.append(host);
    if (preset.kind === "calendar") {
      const config = calendarConfig(preset, currentConfig, options);
      if (preset.config.demoSources) {
        config.sources = globalThis.JSCalendarBuilder.demoSources();
        delete config.events;
      }
      playground = globalThis.JsCalendar.createCalendar(host, config);
      globalThis.demo = { calendar: playground };
      return config;
    }
    const config = pickerConfig(preset, currentConfig, options);
    if (config.popover) {
      const trigger = (
        globalThis.JsCalendarPickers.createPickerTrigger ?? createPickerTrigger
      )(
        host,
        config.appearance ?? {},
        preset.kind === "range-picker" ? "Période" : "Date",
      );
      const popover =
        preset.kind === "range-picker"
          ? globalThis.JsCalendarPickers.createDateRangePopover(
              trigger.element,
              config,
            )
          : globalThis.JsCalendarPickers.createDatePopover(
              trigger.element,
              config,
            );
      playground = {
        destroy() {
          popover.destroy();
          trigger.destroy();
        },
      };
    } else {
      playground =
        preset.kind === "range-picker"
          ? globalThis.JsCalendarPickers.createDateRangePicker(host, config)
          : globalThis.JsCalendarPickers.createDatePicker(host, config);
    }
    return config;
  }

  function mountFramework(rendererRoot, preset, options) {
    const previewApi = frameworkPreviewApi(currentFramework);
    if (!previewApi || typeof previewApi.mountPreview !== "function") {
      throw new TypeError(`${currentFramework} preview bundle is unavailable`);
    }
    const host = document.createElement("div");
    host.className = "demo-framework-preview";
    host.dataset.preview = "";
    rendererRoot.append(host);
    const config =
      preset.kind === "calendar"
        ? calendarConfig(preset, currentConfig, options)
        : pickerConfig(preset, currentConfig, options);
    if (preset.kind === "calendar" && preset.config.demoSources) {
      config.sources = globalThis.JSCalendarBuilder.demoSources();
      delete config.events;
    }
    frameworkPreview = previewApi.mountPreview(host, {
      kind: preset.kind,
      config,
    });
    return config;
  }

  mountPresetPage({
    demoShell,
    presets,
    productName: "js-calendar",
    defaultPresetId: "calendar/month",
    sources: calendarDemoCodeSources,
    kindOf: (preset) => preset.kind,
    components,
    presetsFor: (kind) => presetsByComponent.get(kind),
    presetId: (preset) => preset.id,
    presetTitle: (preset) => preset.title,
    findPreset: (id) => presets.find((preset) => preset.id === id),
    bindSourceSwitch: initializeSourceSwitch,
    clearWorkspace() {
      if (builderForm) destroyForm(builderForm);
      builderForm = undefined;
      const rendererRoot = document.querySelector("#preset-renderer");
      if (rendererRoot instanceof HTMLElement) disposePlayground(rendererRoot);
    },
    renderPreset(preset, reset, hosts, refreshFramework) {
      currentPreset = preset;
      const saved = reset ? null : localStorage.getItem(storageKey(preset.id));
      currentConfig = saved
        ? JSON.parse(saved)
        : structuredClone(preset.config);
      if (reset) localStorage.removeItem(storageKey(preset.id));
      const editor = hosts.builderRoot.querySelector(".demo-mixed-editor");
      const mount = document.createElement("div");
      editor.append(demoShell.settingsButton, mount);
      builderForm = renderForm(
        mount,
        {
          name: "calendar-builder",
          fields: builderFields(preset, currentConfig),
        },
        { colorScheme: document.documentElement.dataset.demoScheme ?? "auto" },
      );
      builderForm.addEventListener("change", () => {
        const values = readForm(builderForm);
        currentConfig = { ...currentConfig, ...values };
        localStorage.setItem(
          storageKey(preset.id),
          JSON.stringify(currentConfig),
        );
        refreshPlayground();
      });
      refreshPlayground = () => {
        disposePlayground(hosts.rendererRoot);
        const options = demoShell.getBuilderOptions();
        const config =
          currentFramework === "react" || currentFramework === "vue"
            ? mountFramework(hosts.rendererRoot, preset, options)
            : mountVanilla(hosts.rendererRoot, preset, options);
        const serializable = { ...config };
        delete serializable.isDisabled;
        hosts.code.textContent = createFrameworkCode(
          currentFramework,
          preset,
          serializable,
        );
      };
      refreshFramework(() => refreshPlayground());
      refreshPlayground();
    },
    onFrameworkChange(framework, refresh) {
      currentFramework = framework;
      return ensureCalendarPreview(framework).then(refresh);
    },
    extraInit() {
      document.addEventListener("jsc-demo:defaultschange", () => {
        if (currentPreset) refreshPlayground();
      });
      document.addEventListener("jsc-demo:schemechange", () => {
        if (currentPreset) refreshPlayground();
      });
    },
  });
}

let currentFramework = "vanilla";
