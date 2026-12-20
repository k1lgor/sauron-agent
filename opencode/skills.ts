import { Plugin, Skill } from "@opencode/plugin";
import { loadSkills, type SkillDef } from "../core/roster.ts";

export async function registerSkills(ctx: Plugin.Context, root: string): Promise<SkillDef[]> {
  const skills = loadSkills(root);
  await ctx.skill.transform((editor) => {
    for (const skill of skills) {
      editor.add({
        id: Skill.ID.make(skill.id),
        name: Skill.Name.make(skill.name),
        description: skill.description,
        path: Skill.Info.fields.path.make(skill.file),
        content: skill.body,
      });
    }
  });
  return skills;
}
