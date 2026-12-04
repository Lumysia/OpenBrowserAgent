import { sendRuntimeRequest } from "./runtime-messages";

export const DESCRIBE_RUN = "describeRun";

type ToolSchema = {
  type: string;
  function: {
    name: string;
    description: string;
    parameters: { required?: string[] };
  };
};

export type RunDescription = {
  system: string;
  tools: ToolSchema[];
  onDemandTools: ToolSchema[];
};

export function describeRun(agentId: string) {
  return sendRuntimeRequest<RunDescription>(
    { type: DESCRIBE_RUN, agentId },
    "Run description",
  );
}
