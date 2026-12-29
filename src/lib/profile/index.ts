import profileAttributes from "#shared/profile.json";
import forbiddenProfileNames from "#src/lib/profile/forbidden";

export function isProfileNameIdValid(value: string): boolean {
  return (
    value.length >= profileAttributes.minLength &&
    value.length <= profileAttributes.maxLength &&
    new RegExp(profileAttributes.regex).test(value) &&
    !forbiddenProfileNames.has(value)
  );
}
