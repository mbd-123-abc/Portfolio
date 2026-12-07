import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { mapDriveFiles } from "../sources/drive.js";

// Feature: daily-grind-content-pipeline, Property 7: Drive files map by folder, and a file in both folders is finished
// **Validates: Requirements 4.2, 4.3, 4.4, 4.5**

// Small id pool so the two folders overlap often.
const idPool = fc.constantFrom("a", "b", "c", "d", "e", "f");
const driveFile = fc.record({
  id: idPool,
  name: fc.string({ maxLength: 30 }),
  modifiedTime: fc
    .integer({ min: 0, max: 4102444799000 })
    .map((ms) => new Date(ms).toISOString()),
  webViewLink: fc.webUrl({ validSchemes: ["http", "https"] }),
});
const fileList = fc.uniqueArray(driveFile, {
  selector: (f) => f.id,
  maxLength: 6,
});

describe("mapDriveFiles", () => {
  it("Property 7: maps by folder; a file in both folders is a single finished item", () => {
    fc.assert(
      fc.property(fileList, fileList, (wip, portfolio) => {
        const items = mapDriveFiles(wip, portfolio);
        const portfolioIds = new Set(portfolio.map((f) => f.id));
        const wipIds = new Set(wip.map((f) => f.id));

        const check = (file, status) => {
          const matches = items.filter((i) => i.id === `drive:${file.id}`);
          expect(matches).toHaveLength(1);
          const item = matches[0];
          expect(item.type).toBe("writing");
          expect(item.status).toBe(status);
          expect(item.title).toBe(file.name);
          if (status === "finished") expect(item.url).toBe(file.webViewLink);
          else expect(item).not.toHaveProperty("url");
          expect(item.date).toBe(new Date(file.modifiedTime).toISOString());
        };

        for (const f of portfolio) check(f, "finished");
        for (const f of wip) if (!portfolioIds.has(f.id)) check(f, "wip");

        const allIds = new Set([...wipIds, ...portfolioIds]);
        expect(items).toHaveLength(allIds.size);
        for (const item of items) expect(item).not.toHaveProperty("blurb");
      }),
      { numRuns: 100 }
    );
  });
});
