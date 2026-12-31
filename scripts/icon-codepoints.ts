/** One icon in `@mdi/svg/meta.json`: its name and its place in the icon font, as hexadecimal. */
export interface IconMeta {
  name: string;
  codepoint: string;
}

/**
 * The name list that the build writes into the app: each icon name with its codepoint in the icon font.
 * With it the app can tell a known icon name from an unknown one, and draw the icon as one character.
 */
export function iconCodepoints(meta: IconMeta[]): Record<string, string> {
  const codepoints: Record<string, string> = {};
  for (const icon of meta) {
    codepoints[icon.name] = icon.codepoint;
  }
  return codepoints;
}
