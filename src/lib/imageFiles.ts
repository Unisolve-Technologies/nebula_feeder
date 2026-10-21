export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MB = 1024 * 1024;

/** Client-side check; the server re-validates type and size. */
export function validateImage(file: File, maxBytes: number): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Use a JPEG, PNG or WebP image.";
  if (file.size > maxBytes) return `The image must be ${maxBytes / MB} MB or smaller.`;
  return null;
}
