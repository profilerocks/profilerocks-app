import { bytesToBase64Length } from "#src/lib/base64";

const DEFAULT_ID_LENGTH = 18;

export function isBase64UrlIdValid(id: string, length: number = bytesToBase64Length(DEFAULT_ID_LENGTH)): boolean {
  return id.length === length && /^[\w-]+$/.test(id);
}
