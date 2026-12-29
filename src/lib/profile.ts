import profileAttributes from "#shared/profile.json";
import redirects from "#shared/redirects.json";

const forbiddenProfileNames = new Set<string>(Object.keys(redirects));

const regexProfileNameId = new RegExp(profileAttributes.regex);

export function isProfileNameIdForbidden(value: string) {
  return forbiddenProfileNames.has(value);
}

export function isProfileNameIdFormatValid(value: string): boolean {
  return regexProfileNameId.test(value);
}

export function isProfileNameIdValid(value: string): boolean {
  return (
    value.length >= profileAttributes.minLength &&
    value.length <= profileAttributes.maxLength &&
    isProfileNameIdFormatValid(value) &&
    !isProfileNameIdForbidden(value)
  );
}
