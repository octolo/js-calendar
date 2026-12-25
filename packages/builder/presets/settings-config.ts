import type { FormConfig, FormNode, FormValues } from "@octolo/js-dynamic-form";
import { createDemoSettingsFormConfig } from "@octolo/js-builder";

function flagField(
  name: string,
  label: string,
  checkboxLabel: string,
  values: FormValues,
  fallback: boolean,
): FormNode {
  return {
    type: "field",
    inputType: "checkbox",
    name,
    label,
    hideLabel: true,
    appearance: "button",
    checkboxLabel,
    checked: typeof values[name] === "boolean" ? values[name] : fallback,
  };
}

export function createSettingsFormConfig(values: FormValues): FormConfig {
  return createDemoSettingsFormConfig(values, [
    {
      type: "fieldset",
      legend: "Calendar",
      fields: [
        {
          type: "row",
          class: "jdf-fit demo-settings-flags",
          fields: [
            flagField("showToolbar", "Toolbar", "toolbar", values, true),
            flagField("showFilters", "Filters", "filters", values, true),
            flagField("allowCreate", "Create", "create", values, true),
          ],
        },
      ],
    },
  ]) as FormConfig;
}
