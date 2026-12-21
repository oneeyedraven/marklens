import yaml from 'js-yaml';

export interface ParsedFrontmatter {
  data: Record<string, unknown> | null;
  body: string;
}

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

export function parseFrontmatter(raw: string): ParsedFrontmatter {
  const match = raw.match(FRONTMATTER_REGEX);
  if (!match) {
    return { data: null, body: raw };
  }

  try {
    const parsed = yaml.load(match[1]);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return {
        data: parsed as Record<string, unknown>,
        body: raw.slice(match[0].length),
      };
    }
  } catch {
    // Malformed YAML: render as normal markdown
  }

  return { data: null, body: raw };
}
