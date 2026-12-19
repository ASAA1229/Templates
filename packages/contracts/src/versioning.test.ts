import { describe, expect, it } from "vitest";
import { bumpSatisfies, classifyBreakingChanges, compareSemver, semverBump } from "./index.js";

const base = {
  kind: "template",
  inputs: [
    { id: "headline", type: "string", required: true, default: "Hello" },
    { id: "theme", type: "select", options: [{ value: "light" }, { value: "dark" }], default: "light" },
  ],
  files: [
    { source: "index.html", target: "index.html" },
    { source: "extra.html", target: "extra.html", when: { input: "theme", equals: "dark" } },
  ],
  dependencies: [],
  compatibility: { generator: 1, adapter: "file-tree", node: ">=22" },
};
const change = (mutate: (copy: typeof base) => void) => {
  const copy = structuredClone(base);
  mutate(copy);
  return copy;
};

describe("semantic versions", () => {
  it("orders versions numerically with pre-releases before their release", () => {
    expect(compareSemver("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compareSemver("2.0.0-rc.1", "2.0.0")).toBeLessThan(0);
    expect(compareSemver("1.0.0", "1.0.0")).toBe(0);
    expect(semverBump("1.2.3", "2.0.0")).toBe("major");
    expect(semverBump("1.2.3", "1.3.0")).toBe("minor");
    expect(semverBump("1.2.3", "1.2.4")).toBe("patch");
    expect(semverBump("1.2.3", "1.2.3")).toBe("none");
  });

  it("checks that a version step is large enough and moves forward", () => {
    expect(bumpSatisfies("1.0.0", "1.0.1", "patch")).toBe(true);
    expect(bumpSatisfies("1.0.0", "1.0.1", "minor")).toBe(false);
    expect(bumpSatisfies("1.0.0", "1.1.0", "minor")).toBe(true);
    expect(bumpSatisfies("1.0.0", "1.9.0", "major")).toBe(false);
    expect(bumpSatisfies("1.0.0", "2.0.0", "major")).toBe(true);
    expect(bumpSatisfies("1.0.0", "0.9.0", "patch")).toBe(false);
    expect(bumpSatisfies("0.3.0", "0.4.0", "major")).toBe(true);
    expect(bumpSatisfies("2.0.0-rc.1", "2.0.0", "major")).toBe(true);
  });
});

describe("template compatibility rules", () => {
  it("treats identical manifests and content-only changes as patches", () => {
    expect(classifyBreakingChanges(base, structuredClone(base))).toEqual({ breaking: [], requiredBump: "patch" });
    const cosmetic = { ...structuredClone(base), title: "New title" };
    expect(classifyBreakingChanges(base, cosmetic).requiredBump).toBe("patch");
  });

  it("treats added optional inputs, files and dependency changes as minor", () => {
    const added = change((m) => m.inputs.push({ id: "phone", type: "string", required: false, default: "" }));
    expect(classifyBreakingChanges(base, added)).toEqual({ breaking: [], requiredBump: "minor" });
    const file = change((m) => m.files.push({ source: "about.html", target: "about.html" }));
    expect(classifyBreakingChanges(base, file).requiredBump).toBe("minor");
    const optionAdded = change((m) => m.inputs[1]!.options!.push({ value: "blue" }));
    expect(classifyBreakingChanges(base, optionAdded).requiredBump).toBe("patch");
  });

  it("flags every breaking change and requires a major bump", () => {
    const cases: [string, (m: typeof base) => void][] = [
      ['input "theme" removed', (m) => void m.inputs.pop()],
      ['input "headline" changed type from string to text', (m) => void (m.inputs[0]!.type = "text")],
      ['input "theme" option "dark" removed', (m) => void m.inputs[1]!.options!.pop()],
      [
        'new input "taxId" is required and has no default',
        (m) => void m.inputs.push({ id: "taxId", type: "string", required: true } as never),
      ],
      ['output file "index.html" removed', (m) => void m.files.shift()],
      ["generator changed from 1 to 2", (m) => void (m.compatibility.generator = 2)],
      ["adapter changed from file-tree to react-vite", (m) => void (m.compatibility.adapter = "react-vite")],
      ["minimum Node.js raised from 22 to 24", (m) => void (m.compatibility.node = ">=24")],
      ["kind changed from template to starter", (m) => void (m.kind = "starter")],
    ];
    for (const [message, mutate] of cases) {
      const result = classifyBreakingChanges(base, change(mutate));
      expect(result.requiredBump, message).toBe("major");
      expect(result.breaking, message).toContain(message);
    }
    // Dropping a conditional output is not breaking (it only appeared for some inputs).
    expect(
      classifyBreakingChanges(
        base,
        change((m) => void m.files.pop()),
      ).breaking,
    ).toEqual([]);
  });
});
