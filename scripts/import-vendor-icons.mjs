import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../", import.meta.url));
const iconDir = "packages/react/src/components/Icon";
const numberPattern = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;
const drawingTags = new Set(["path", "line", "polyline", "polygon", "rect", "circle", "ellipse"]);

function compact(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`Invalid SVG number "${value}"`);
  return String(Number(number.toFixed(3)));
}

const pathArity = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

function compactPath(d) {
  if (!d || !/^[Mm]/.test(d)) throw new Error("Path must begin with a moveto");
  const number = new RegExp(numberPattern.source, "y");
  const separator = /[\s,]*/y;
  const output = d.startsWith("m") ? ["M0", "0"] : [];
  let command;
  let count = 0;
  let arity = 0;
  let index = 0;

  while (index < d.length) {
    separator.lastIndex = index;
    index += separator.exec(d)[0].length;
    const next = d[index];
    if (Object.hasOwn(pathArity, next?.toUpperCase())) {
      if (arity && (!count || count % arity)) throw new Error("Incomplete path command");
      command = next.toUpperCase();
      arity = pathArity[command];
      count = 0;
      output.push(next);
      index++;
      continue;
    }
    const isArcFlag = command === "A" && [3, 4].includes(count % arity);
    number.lastIndex = index;
    const token = isArcFlag ? (/^[01]$/.test(next) ? next : undefined) : number.exec(d)?.[0];
    if (!arity || !token) throw new Error("Invalid path argument");
    output.push(compact(token));
    count++;
    index += token.length;
  }
  if (arity && (!count || count % arity)) throw new Error("Incomplete path command");
  return output.join(" ").replace(/ ?([MmLlHhVvCcSsQqTtAaZz]) ?/g, "$1");
}

function toPath(tag, attrs) {
  const num = (name, fallback) => {
    const value = attrs[name] ?? fallback;
    if (
      value === undefined ||
      (typeof value === "string" && !/^[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?$/.test(value.trim()))
    ) {
      throw new Error(`Invalid or missing ${tag} ${name}`);
    }
    return Number(value);
  };
  const p = (...values) => values.map(compact).join(" ");

  switch (tag) {
    case "path":
      return compactPath(attrs.d?.trim());
    case "line":
      return `M ${p(num("x1", 0), num("y1", 0))} L ${p(num("x2", 0), num("y2", 0))}`;
    case "polyline":
    case "polygon": {
      const points = attrs.points?.match(numberPattern) ?? [];
      if (
        points.length < 2 ||
        points.length % 2 ||
        attrs.points.replace(numberPattern, "").replace(/[\s,]/g, "")
      ) {
        throw new Error(`Invalid ${tag} points`);
      }
      const pairs = [];
      for (let index = 0; index < points.length; index += 2) {
        pairs.push(p(points[index], points[index + 1]));
      }
      return `M ${pairs.join(" L ")}${tag === "polygon" ? " Z" : ""}`;
    }
    case "rect": {
      const x = num("x", 0);
      const y = num("y", 0);
      const width = num("width");
      const height = num("height");
      const rx = Math.min(num("rx", attrs.ry ?? 0), width / 2);
      const ry = Math.min(num("ry", attrs.rx ?? 0), height / 2);
      if (Math.min(width, height, rx, ry) < 0) throw new Error("Negative rect dimension");
      const right = x + width;
      const bottom = y + height;
      if (!rx || !ry) return `M ${p(x, y)} H ${p(right)} V ${p(bottom)} H ${p(x)} Z`;
      const arc = `A ${p(rx, ry)} 0 0 1`;
      return [
        `M ${p(x + rx, y)} H ${p(right - rx)} ${arc} ${p(right, y + ry)}`,
        `V ${p(bottom - ry)} ${arc} ${p(right - rx, bottom)}`,
        `H ${p(x + rx)} ${arc} ${p(x, bottom - ry)}`,
        `V ${p(y + ry)} ${arc} ${p(x + rx, y)} Z`,
      ].join(" ");
    }
    case "circle":
    case "ellipse": {
      const x = num("cx", 0);
      const y = num("cy", 0);
      const rx = num(tag === "circle" ? "r" : "rx");
      const ry = tag === "circle" ? rx : num("ry");
      if (Math.min(rx, ry) < 0) throw new Error(`Negative ${tag} radius`);
      const arc = `A ${p(rx, ry)} 0 0 1`;
      return `M ${p(x + rx, y)} ${arc} ${p(x - rx, y)} ${arc} ${p(x + rx, y)} Z`;
    }
  }
}

export function svgToPath(svg, source) {
  // The vendored files use quoted attributes and contain only SVG elements.
  const xml = svg.replace(/<!--[\s\S]*?-->/g, "").replace(/^\s*<\?xml[^?]*\?>/, "");
  const tagPattern = /<\/?[a-z][\w.-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  const stack = [];
  const elements = [];
  let end = 0;

  for (const match of xml.matchAll(tagPattern)) {
    if (xml.slice(end, match.index).trim()) throw new Error("Unexpected SVG content");
    end = match.index + match[0].length;
    const [, closing, tag, tail] = /^<(\/?)([\w.-]+)([\s\S]*)>$/.exec(match[0]);
    if (closing) {
      if (tail.trim() || stack.pop() !== tag) throw new Error(`Unexpected closing tag </${tag}>`);
      continue;
    }
    const attrs = Object.create(null);
    const attributeText = tail.replace(/\/\s*$/, "");
    const remainder = attributeText.replace(
      /\s+([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
      (_, key, double, single) => {
        if (key in attrs) throw new Error(`Duplicate SVG attribute ${key}`);
        attrs[key] = double ?? single;
        return "";
      },
    );
    if (remainder.trim()) throw new Error(`Invalid attributes on <${tag}>`);
    if (!stack.length && (elements.length || tag !== "svg" || attrs.viewBox !== "0 0 24 24")) {
      throw new Error('Expected root SVG with viewBox "0 0 24 24"');
    }
    if ("transform" in attrs || /(?:^|;)\s*transform\s*:/i.test(attrs.style ?? "")) {
      throw new Error(`Transform on <${tag}>`);
    }
    const fills = [...(attrs.style ?? "").matchAll(/(?:^|;)\s*fill\s*:\s*([^;]*)/gi)];
    if (("fill" in attrs && attrs.fill !== "none") || fills.some(([, fill]) => fill.trim() !== "none")) {
      throw new Error(`Non-none fill on <${tag}>`);
    }
    elements.push({ tag, attrs });
    if (!tail.endsWith("/")) stack.push(tag);
  }
  if (stack.length || xml.slice(end).trim() || !elements.length) throw new Error("Incomplete SVG");
  const paths = [];
  for (const [index, { tag, attrs }] of elements.entries()) {
    if (index === 0 || tag === "g") continue;
    if (!drawingTags.has(tag)) throw new Error(`Unsupported SVG element <${tag}>`);
    paths.push(toPath(tag, attrs));
  }
  const pathCount = elements.filter(({ tag }) => tag === "path").length;
  if (source === "rune" && pathCount !== 1) {
    throw new Error(`Expected exactly one Rune path, found ${pathCount}`);
  }
  if (!paths.length) throw new Error("SVG contains no drawing elements");
  return paths.join(" ");
}

function readMapping(adr, handDrawnNames) {
  const lines = adr.split(/\r?\n/);
  const header = lines.findIndex((line) =>
    /^\|\s*Kalaa name\s*\|\s*Source\s*\|\s*Upstream icon\s*\|$/i.test(line),
  );
  if (header < 0) throw new Error("Missing icon mapping table");
  const names = new Set();
  const rows = [];
  for (const line of lines.slice(header + 2)) {
    if (!line.startsWith("|")) break;
    const row =
      /^\|\s*([a-z][a-z0-9-]*)\s*\|\s*(rune|lucide)\s*\|\s*([a-z0-9-]+(?:\/[a-z0-9-]+)*)\s*\|$/i.exec(line);
    if (!row) throw new Error(`Invalid icon mapping row: ${line}`);
    const [, name, source, upstream] = row;
    if (/brand|logo/i.test(upstream)) throw new Error(`Denied brand or logo path: ${upstream}`);
    if (names.has(name)) throw new Error(`Duplicate Kalaa icon name: ${name}`);
    if (handDrawnNames.has(name)) throw new Error(`Hand-drawn icon already exists: ${name}`);
    names.add(name);
    rows.push({ name, source, upstream });
  }
  if (!rows.length) throw new Error("Icon mapping table is empty");
  return rows;
}

export function importIcons({ root = repo, warn = console.warn } = {}) {
  const read = (path) => readFileSync(resolve(root, path), "utf8");
  const component = read(`${iconDir}/Icon.tsx`);
  const handDrawn = /const handDrawnIconPaths = \{([\s\S]*?)^\} as const;/m.exec(component);
  if (!handDrawn) throw new Error("Missing handDrawnIconPaths in Icon.tsx");
  const handDrawnNames = new Set(
    [...handDrawn[1].matchAll(/^\s*(?:"([^"]+)"|([\w-]+)):\s*"/gm)].map(([, quoted, bare]) => quoted ?? bare),
  );
  const adr = read("docs/decisions/ADR-001-icons-vendor.md");
  const rows = readMapping(adr, handDrawnNames);
  const versions = {
    rune: /\| commit \`([0-9a-f]{40})\`/i.exec(adr)?.[1].slice(0, 7),
    lucide: /\| release \`([\d.]+)\`/.exec(adr)?.[1],
  };
  const licences = { rune: "Apache-2.0", lucide: "ISC" };
  const lines = [
    "// GENERATED by scripts/import-vendor-icons.mjs — do not edit",
    "// prettier-ignore",
    "export const vendorIconPaths = {",
  ];
  let rejected = 0;
  for (const { name, source, upstream } of rows) {
    if (!versions[source]) throw new Error(`Missing pinned ${source} version`);
    let d;
    try {
      const svg = read(`vendor/icons-src/${source}/${upstream.replaceAll("/", "_")}.svg`);
      d = svgToPath(svg, source);
    } catch (error) {
      rejected++;
      warn(`Rejected ${name} (${source}:${upstream}): ${error.message}`);
      continue;
    }
    lines.push(`  // ${source}:${upstream}@${versions[source]} ${licences[source]}`);
    lines.push(`  ${name.includes("-") ? JSON.stringify(name) : name}: ${JSON.stringify(d)},`);
  }
  if (rejected) throw new Error(`Vendor icon import rejected ${rejected} invalid SVG files`);

  lines.push("} as const;", "");
  const output = lines.join("\n");
  writeFileSync(resolve(root, iconDir, "iconPaths.vendor.ts"), output);
  return output;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  importIcons();
}
