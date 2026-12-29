import displayNameAttributes from "#shared/display.json";

const regexDisallowedDisplayNameCharacters: RegExp = new RegExp(displayNameAttributes.regexDisallowed, "gu");

export function normalizeDisplayName(value: string): string {
  return value.replaceAll(regexDisallowedDisplayNameCharacters, "").replaceAll(/\p{Zs}+/gu, " ").trim();
}
