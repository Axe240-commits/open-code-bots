import { describe, expect, it } from "vitest";
import { DEFAULT_ROUTINE, getTemplate, TEMPLATE_GROUPS, TEMPLATE_GROUP_ORDER, TEMPLATES } from "../src/templates.js";
import { AVATAR_MAP } from "../src/avatars.js";

describe("agent templates", () => {
  it("contains 14 unique templates with complete agent inputs", () => {
    expect(TEMPLATES).toHaveLength(14);
    expect(new Set(TEMPLATES.map((template) => template.id)).size).toBe(TEMPLATES.length);
    for (const template of TEMPLATES) {
      expect(template.name.length).toBeGreaterThan(0);
      expect(template.category.length).toBeGreaterThan(0);
      expect(template.agent.name.length).toBeGreaterThan(0);
      expect(template.agent.task.length).toBeGreaterThan(20);
      expect(template.agent.runPrompt.length).toBeGreaterThan(5);
      expect(template.agent.templateId).toBe(template.id);
      expect(template.agent.avatar).toBeTruthy();
      expect(AVATAR_MAP[template.agent.avatar!]).toBeDefined();
      expect(Object.keys(template.agent.customPermissions).sort()).toEqual(
        ["edit", "read", "shell", "skill", "subagent", "web"].sort(),
      );
    }
  });

  it("groups every template exactly once in the expected order", () => {
    expect(TEMPLATE_GROUPS.map((group) => group.category)).toEqual(TEMPLATE_GROUP_ORDER);
    const grouped = TEMPLATE_GROUPS.flatMap((group) => group.templates.map((template) => template.id));
    expect(grouped.sort()).toEqual(TEMPLATES.map((template) => template.id).sort());
  });

  it("documents the per-team-chat delegation limit in the team lead template (H18)", () => {
    const lead = getTemplate("team-lead");
    expect(lead).toBeTruthy();
    expect(lead!.agent.task).toContain("Maximal 8 Delegationen pro Team-Chat");
    expect(lead!.agent.task).toContain("zurückgesetzt bei runTeam und stopTeam");
    expect(lead!.agent.task).not.toMatch(/pro Lauf/);
  });

  it("ships a balanced blank agent and a review-preset repo reviewer", () => {
    expect(getTemplate("blank")?.agent.preset).toBe("balanced");
    const reviewer = getTemplate("repo-reviewer");
    expect(reviewer?.agent.preset).toBe("review");
    expect(reviewer?.agent.avatar).toBe("reviewer");
    expect(reviewer?.agent.task).toContain("Review");
    expect(getTemplate("does-not-exist")).toBeUndefined();
    expect(DEFAULT_ROUTINE.prompt.length).toBeGreaterThan(5);
  });
});
