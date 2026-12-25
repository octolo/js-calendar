import { destroyForm, readForm, renderForm } from "@octolo/js-dynamic-form";
import type { FormConfig, FormValues } from "@octolo/js-dynamic-form";
import {
  appearanceColorPreset,
  matchAppearanceColorPreset,
} from "@octolo/js-builder";
import type { AppearanceColorPreset } from "@octolo/js-builder";
import { createSettingsFormConfig } from "./settings-config.ts";
import {
  clearedDemoColorPresetValues,
  colorFormValues,
  createColorProbe,
  demoFrameworks,
  initializeDemoShell as mountDemoShell,
  isHexColor,
  isOneOf,
  isRecord,
  readOptionalPixels,
  readPreferenceChoice,
  readPreferenceColors,
  resolveProbeColors,
  saveDemoPreferences,
  workspaceViews,
} from "@octolo/js-builder";
import type {
  DemoFormAdapter,
  DemoScheme,
  DemoShellHandle,
  DemoView,
} from "@octolo/js-builder";

type CalendarTheme =
  | "none"
  | "default"
  | "glass"
  | "octolo"
  | "octolo-primary"
  | "octolo-secondary";

const calendarThemes = [
  "none",
  "default",
  "glass",
  "octolo",
  "octolo-primary",
  "octolo-secondary",
] as const;
type CalendarSize = "small" | "normal" | "large";

interface DemoPreferences {
  demoScheme?: DemoScheme;
  theme?: CalendarTheme;
  size?: CalendarSize;
  radius?: number;
  borderWidth?: number;
  primaryColor?: string;
  secondaryColor?: string;
  view?: DemoView;
  showToolbar?: boolean;
  showFilters?: boolean;
  allowCreate?: boolean;
}

export interface DemoCalendarOptions {
  theme: CalendarTheme;
  size: CalendarSize;
  colorScheme: DemoScheme;
  radius?: string;
  borderWidth?: string;
  primaryColor?: string;
  secondaryColor?: string;
  showToolbar: boolean;
  showFilters: boolean;
  allowCreate: boolean;
}

const preferencesKey = "jsc-demo-preferences";
const frameworks = demoFrameworks("JsCalendar", "calendar");
const formAdapter: DemoFormAdapter = {
  renderForm: (host, config, options) =>
    renderForm(host, config as FormConfig, options),
  destroyForm,
  readForm,
};

function readPreferences(): DemoPreferences {
  const stored = localStorage.getItem(preferencesKey);
  if (stored === null) return {};
  const parsed: unknown = JSON.parse(stored);
  if (!isRecord(parsed)) throw new TypeError("Invalid demo preferences");
  const preferences: DemoPreferences = {
    demoScheme: readPreferenceChoice(
      parsed.demoScheme,
      ["auto", "light", "dark"],
      "Invalid demo interface color mode",
    ),
    theme: readPreferenceChoice(
      parsed.theme,
      calendarThemes,
      "Invalid calendar theme preference",
    ),
    size: readPreferenceChoice(
      parsed.size,
      ["small", "normal", "large"],
      "Invalid calendar size preference",
    ),
    ...readPreferenceColors(parsed),
  };
  const radius = readOptionalPixels(
    parsed.radius,
    "Invalid calendar radius preference",
  );
  if (radius !== undefined) preferences.radius = radius;
  const borderWidth = readOptionalPixels(
    parsed.borderWidth,
    "Invalid calendar border width preference",
  );
  if (borderWidth !== undefined) preferences.borderWidth = borderWidth;
  if (parsed.view !== undefined) {
    if (!isOneOf(parsed.view, workspaceViews)) {
      throw new TypeError("Invalid workspace view preference");
    }
    preferences.view = parsed.view;
  }
  for (const key of ["showToolbar", "showFilters", "allowCreate"] as const) {
    if (typeof parsed[key] === "boolean") preferences[key] = parsed[key];
  }
  migrateLegacyOctoloTheme(preferences);
  return preferences;
}

function migrateLegacyOctoloTheme(preferences: DemoPreferences): void {
  if (
    preferences.theme !== "octolo-primary" &&
    preferences.theme !== "octolo-secondary"
  ) {
    return;
  }
  const preset = appearanceColorPreset(preferences.theme);
  if (!preferences.primaryColor && preset) {
    preferences.primaryColor = preset.primaryColor;
  }
  if (!preferences.secondaryColor && preset) {
    preferences.secondaryColor = preset.secondaryColor;
  }
  preferences.theme = "octolo";
}

function flag(
  preferences: DemoPreferences,
  name: "showToolbar" | "showFilters" | "allowCreate",
) {
  return typeof preferences[name] === "boolean" ? preferences[name] : true;
}

function savePreferences(preferences: DemoPreferences): void {
  saveDemoPreferences(preferencesKey, preferences);
}

function matchedAppearancePreset(preferences: DemoPreferences) {
  const id = matchAppearanceColorPreset({
    theme: preferences.theme ?? "default",
    radius:
      preferences.radius === undefined ? undefined : `${preferences.radius}px`,
    primaryColor: preferences.primaryColor ?? "",
    secondaryColor: preferences.secondaryColor ?? "",
  });
  return id ? appearanceColorPreset(id) : undefined;
}

function calendarColorScheme(preferences: DemoPreferences): DemoScheme {
  return (
    matchedAppearancePreset(preferences)?.colorScheme ??
    preferences.demoScheme ??
    "auto"
  );
}

function getSettingsFormValues(preferences: DemoPreferences): FormValues {
  const values: FormValues = {
    theme: preferences.theme ?? "default",
    colorScheme: calendarColorScheme(preferences),
    size: preferences.size ?? "normal",
    radius: preferences.radius === undefined ? "" : String(preferences.radius),
    borderWidth:
      preferences.borderWidth === undefined
        ? ""
        : String(preferences.borderWidth),
    showToolbar: flag(preferences, "showToolbar"),
    showFilters: flag(preferences, "showFilters"),
    allowCreate: flag(preferences, "allowCreate"),
    ...colorFormValues({
      primaryColor: preferences.primaryColor,
      secondaryColor: preferences.secondaryColor,
    }),
    ...resolveProbeColors(
      createColorProbe("jsc-calendar", {
        jscColorScheme: calendarColorScheme(preferences),
      }),
      {
        primaryColor: preferences.primaryColor ?? "var(--demo-surface)",
        secondaryColor: preferences.secondaryColor ?? "var(--demo-text)",
      },
    ),
  };
  return {
    ...values,
    colorPreset: matchAppearanceColorPreset({
      theme: typeof values.theme === "string" ? values.theme : "default",
      radius:
        values.radius === "" || values.radius === undefined
          ? undefined
          : `${values.radius}px`,
      primaryColor:
        values.primaryColorEnabled === true &&
        typeof values.primaryColor === "string"
          ? values.primaryColor
          : "",
      secondaryColor:
        values.secondaryColorEnabled === true &&
        typeof values.secondaryColor === "string"
          ? values.secondaryColor
          : "",
    }),
  };
}

function applyColorPresetValues(
  values: FormValues,
  preset: AppearanceColorPreset,
): FormValues {
  const radius = preset.radius ? Number.parseFloat(preset.radius) : "";
  return {
    ...values,
    theme: preset.theme,
    primaryColor: preset.primaryColor,
    primaryColorEnabled: true,
    secondaryColor: preset.secondaryColor,
    secondaryColorEnabled: true,
    colorPreset: preset.id,
    colorScheme: preset.colorScheme ?? values.colorScheme,
    radius: Number.isFinite(radius) ? String(radius) : "",
  };
}

function settingsToOptions(values: FormValues): DemoCalendarOptions {
  const theme = values.theme;
  const size = values.size;
  if (!isOneOf(theme, calendarThemes)) {
    throw new TypeError("Invalid calendar theme setting");
  }
  if (!isOneOf(size, ["small", "normal", "large"])) {
    throw new TypeError("Invalid calendar size setting");
  }
  const radius = readOptionalPixels(
    values.radius,
    "Invalid calendar radius setting",
  );
  const borderWidth = readOptionalPixels(
    values.borderWidth,
    "Invalid calendar border width setting",
  );
  const colorScheme = isOneOf(values.colorScheme, ["auto", "light", "dark"])
    ? values.colorScheme
    : "auto";
  return {
    theme,
    size,
    colorScheme,
    showToolbar: values.showToolbar !== false,
    showFilters: values.showFilters !== false,
    allowCreate: values.allowCreate !== false,
    ...(radius === undefined ? {} : { radius: `${radius}px` }),
    ...(borderWidth === undefined ? {} : { borderWidth: `${borderWidth}px` }),
    ...(values.primaryColorEnabled === true && isHexColor(values.primaryColor)
      ? { primaryColor: values.primaryColor }
      : {}),
    ...(values.secondaryColorEnabled === true &&
    isHexColor(values.secondaryColor)
      ? { secondaryColor: values.secondaryColor }
      : {}),
  };
}

function updatePreferenceSettings(
  preferences: DemoPreferences,
  values: FormValues,
) {
  const options = settingsToOptions(values);
  preferences.theme = options.theme;
  preferences.size = options.size;
  const radius = readOptionalPixels(
    values.radius,
    "Invalid calendar radius setting",
  );
  if (radius === undefined) delete preferences.radius;
  else preferences.radius = radius;
  const borderWidth = readOptionalPixels(
    values.borderWidth,
    "Invalid calendar border width setting",
  );
  if (borderWidth === undefined) delete preferences.borderWidth;
  else preferences.borderWidth = borderWidth;
  if (options.primaryColor) preferences.primaryColor = options.primaryColor;
  else delete preferences.primaryColor;
  if (options.secondaryColor)
    preferences.secondaryColor = options.secondaryColor;
  else delete preferences.secondaryColor;
  preferences.showToolbar = options.showToolbar;
  preferences.showFilters = options.showFilters;
  preferences.allowCreate = options.allowCreate;
}

export function initializeDemoShell(): DemoShellHandle<DemoCalendarOptions> {
  const preferences = readPreferences();
  return mountDemoShell({
    adapter: formAdapter,
    chrome: {
      bodyClass: "jsc-demo",
      brandMark: "C",
      brandName: "js-calendar",
      brandLabel: "js-calendar presets",
      drawerIntro: "Shared defaults for the calendar preview.",
    },
    storagePrefix: "jsc-demo",
    schemeEvent: "jsc-demo:schemechange",
    defaultsEvent: "jsc-demo:defaultschange",
    preferences,
    savePreferences: () => savePreferences(preferences),
    getSettingsFormValues: () => getSettingsFormValues(preferences),
    createSettingsConfig: (values) =>
      createSettingsFormConfig(values as FormValues),
    applyColorPreset: (values, selected) => {
      const preset = selected ? appearanceColorPreset(selected) : undefined;
      return preset
        ? applyColorPresetValues(
            { ...values, colorPreset: selected } as FormValues,
            preset,
          )
        : clearedDemoColorPresetValues(values);
    },
    rematchColorPreset: (values) => {
      values.colorPreset = matchAppearanceColorPreset({
        theme: typeof values.theme === "string" ? values.theme : "default",
        radius:
          values.radius === "" || values.radius === undefined
            ? undefined
            : `${values.radius}px`,
        primaryColor:
          values.primaryColorEnabled === true &&
          typeof values.primaryColor === "string"
            ? values.primaryColor
            : "",
        secondaryColor:
          values.secondaryColorEnabled === true &&
          typeof values.secondaryColor === "string"
            ? values.secondaryColor
            : "",
      });
    },
    applySettingsChange: (values) => {
      updatePreferenceSettings(preferences, values as FormValues);
      savePreferences(preferences);
      const formValues = getSettingsFormValues(preferences);
      document.dispatchEvent(
        new CustomEvent("jsc-demo:defaultschange", {
          detail: { ...settingsToOptions(formValues), formValues },
        }),
      );
      return formValues;
    },
    getBuilderOptions: () =>
      settingsToOptions(getSettingsFormValues(preferences)),
    defaultsDetail: (formValues) => ({
      ...settingsToOptions(formValues as FormValues),
      formValues,
    }),
    frameworks,
    selectorAfterMount(form) {
      form.style.setProperty("--jdf-theme-color", "var(--demo-surface)");
      form.style.setProperty("--jdf-theme-text", "var(--demo-text)");
      form.style.setProperty("--jdf-custom-radius", "0.7rem");
    },
    selectorSchemeEvent: "jsc-demo:schemechange",
  });
}
