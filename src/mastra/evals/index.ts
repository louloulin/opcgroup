/**
 * Mastra eval registry.
 *
 * The current app does not install `@mastra/evals`, so this module exposes a
 * stable no-op registry that can be swapped for real Mastra metrics when the
 * dependency is added. Keeping the shape here lets workflows reference eval
 * suites without making production builds depend on an optional package.
 */

export type EvalSuiteName = "chat" | "discovery" | "healthCheck";

export type EvalSuite = {
  enabled: false;
  metrics: [];
  reason: string;
};

const disabledSuite: EvalSuite = {
  enabled: false,
  metrics: [],
  reason: "@mastra/evals is not installed",
};

export const chatEvals = disabledSuite;
export const discoveryEvals = disabledSuite;
export const healthCheckEval = disabledSuite;

export function getEvalSuite(_name: EvalSuiteName): EvalSuite {
  return disabledSuite;
}
