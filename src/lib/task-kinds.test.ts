import { describe, expect, it } from "vitest";

import { TASK_KIND_LABELS, TASK_KIND_OPTIONS, TASK_KIND_STYLES } from "@/lib/task-kinds";

describe("task kinds", () => {
  it("exposes reunião as a selectable task kind with its visual identity", () => {
    expect(TASK_KIND_LABELS.reuniao).toBe("Reunião");
    expect(TASK_KIND_OPTIONS).toContainEqual({ value: "reuniao", label: "Reunião" });
    expect(TASK_KIND_STYLES.reuniao).toContain("sky");
  });

  it("keeps one option for every configured kind", () => {
    expect(TASK_KIND_OPTIONS.map(({ value }) => value)).toEqual(Object.keys(TASK_KIND_LABELS));
    expect(new Set(TASK_KIND_OPTIONS.map(({ value }) => value)).size).toBe(TASK_KIND_OPTIONS.length);
  });
});
