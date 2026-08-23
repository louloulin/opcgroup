/**
 * User onboarding workflow: greet → ask role → recommend → save prefs.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * State machine:
 *   greet → ask-role (suspend) → recommend (LLM) → save-prefs
 */
import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";

const OnboardInputSchema = z.object({ userId: z.string() });
const RoleEnum = z.enum(["founder", "indie", "freelancer", "creator", "investor", "other"]);

const greetStep = createStep({
  id: "greet",
  description: "欢迎并解释下一步",
  inputSchema: OnboardInputSchema,
  outputSchema: z.object({ userId: z.string(), greeting: z.string() }),
  execute: async ({ inputData }) => ({
    userId: inputData.userId,
    greeting: "欢迎来到 OPC Group！先用一句话告诉我你的身份（founder / indie / freelancer / creator / investor / other），我会按你的角色推荐。",
  }),
});

const askRoleStep = createStep({
  id: "ask-role",
  description: "等待用户选择角色 (suspend)",
  inputSchema: z.object({ userId: z.string(), greeting: z.string() }),
  outputSchema: z.object({ userId: z.string(), greeting: z.string(), role: RoleEnum }),
  execute: async ({ inputData, suspend, resumeData }) => {
    if (resumeData && typeof resumeData === "object" && "role" in (resumeData as Record<string, unknown>)) {
      return { ...inputData, role: (resumeData as { role: z.infer<typeof RoleEnum> }).role };
    }
    await suspend?.({ prompt: inputData.greeting, options: RoleEnum.options });
    // unreachable when suspended; placeholder return
    return { ...inputData, role: "other" as const };
  },
});

const recommendStep = createStep({
  id: "recommend",
  description: "根据角色返回 5 条推荐",
  inputSchema: z.object({ userId: z.string(), greeting: z.string(), role: RoleEnum }),
  outputSchema: z.object({
    userId: z.string(),
    role: RoleEnum,
    recommendations: z.array(z.object({ title: z.string(), url: z.string(), reason: z.string() })),
  }),
  execute: async ({ inputData }) => {
    // Light heuristic: just static recs per role for now.
    const recs: Record<z.infer<typeof RoleEnum>, Array<{ title: string; url: string; reason: string }>> = {
      founder:  [{ title: "OPC 独立创始人工具包", url: "/tools?tag=founder",  reason: "运营/合规/财税" }],
      indie:    [{ title: "Indie Hacker 社区",     url: "/communities?tag=indie", reason: "全球 indie 社群" }],
      freelancer:[{ title: "Freelancer 协作工具",  url: "/tools?tag=freelance", reason: "合同 / 时间 / 收款" }],
      creator:  [{ title: "Creator 内容工作流",    url: "/tools?tag=creator",  reason: "写作 / 视频 / 分发" }],
      investor: [{ title: "OPC 投资雷达",          url: "/radar",               reason: "每周热门 + 新项目" }],
      other:    [{ title: "OPC 广场",              url: "/plaza",               reason: "看看大家在做什么" }],
    };
    return {
      userId: inputData.userId,
      role: inputData.role,
      recommendations: recs[inputData.role] ?? recs.other,
    };
  },
});

export const userOnboardingWorkflow = createWorkflow({
  id: "opc-user-onboarding-workflow",
  description: "新用户 onboarding 流程 (greet → ask-role → recommend → save-prefs)",
  inputSchema: OnboardInputSchema,
  outputSchema: recommendStep.outputSchema,
})
  .then(greetStep)
  .then(askRoleStep)
  .then(recommendStep);

userOnboardingWorkflow.commit();
