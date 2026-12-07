// @vitest-environment node
// Smoke tests. Validates: Requirements 1.5, 1.7, 9.5, 14.1, 14.4
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

function walk(dir) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return [];
  const out = [];
  for (const name of readdirSync(abs)) {
    const rel = join(dir, name);
    if (name === "__tests__" || name === "fixtures") continue;
    if (statSync(join(ROOT, rel)).isDirectory()) out.push(...walk(rel));
    else out.push(rel);
  }
  return out;
}

const importSpecs = (src) => {
  const specs = [];
  const re = /(?:import\s[^"']*?from\s*|import\s*\(?\s*|require\(\s*)["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(src))) specs.push(m[1]);
  return specs;
};

const FORBIDDEN =
  /refresh|pipeline|portfolio\/sources|\.\/sources|\.\.\/sources/;

describe("smoke", () => {
  it("vercel.json has the daily refresh cron", () => {
    const cfg = JSON.parse(read("vercel.json"));
    expect(cfg.crons).toContainEqual({ path: "/api/refresh", schedule: "0 8 * * *" });
  });

  it(".gitignore still excludes .env", () => {
    const lines = read(".gitignore").split(/\r?\n/).map((l) => l.trim());
    expect(lines).toContain(".env");
  });

  it("no NEXT_PUBLIC_ in server-side pipeline code", () => {
    const files = [
      ...walk("lib/portfolio"),
      ...walk("app/api/refresh"),
      ...walk("app/api/portfolio"),
    ];
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(read(f), relative(ROOT, join(ROOT, f))).not.toContain("NEXT_PUBLIC_");
    }
  });

  it("read path does not import the refresh pipeline or sources", () => {
    const files = [
      ...walk("app/dailygrind"),
      "lib/portfolio/parse.js",
      "lib/portfolio/portfolioHandler.js",
      "app/api/portfolio/route.js",
    ];
    for (const f of files) {
      for (const spec of importSpecs(read(f))) {
        expect(FORBIDDEN.test(spec), `${f} imports ${spec}`).toBe(false);
      }
    }
  });

  it("route modules export GET", () => {
    expect(read("app/api/refresh/route.js")).toMatch(/export\s+(async\s+)?function\s+GET\b|export\s+const\s+GET\b/);
    expect(read("app/api/portfolio/route.js")).toMatch(/export\s+(async\s+)?function\s+GET\b|export\s+const\s+GET\b/);
  });

  it(".env.example exists with no NEXT_PUBLIC_ and no secret values", () => {
    expect(existsSync(join(ROOT, ".env.example"))).toBe(true);
    const text = read(".env.example");
    const entries = text.split(/\r?\n/).filter((l) => !l.trim().startsWith("#"));
    for (const l of entries) expect(l).not.toContain("NEXT_PUBLIC_");
    const assignments = entries.filter((l) => /^[A-Z][A-Z0-9_]*=/.test(l));
    expect(assignments.length).toBeGreaterThan(0);
    for (const l of assignments) expect(l, l).toMatch(/^[A-Z][A-Z0-9_]*=\s*$/);
  });
});
