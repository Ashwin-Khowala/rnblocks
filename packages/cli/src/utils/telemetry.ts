const CLI_VERSION = "0.1.6";

export type CliCallerType =
  | "agent_env"
  | "ci"
  | "non_interactive"
  | "interactive";

function detectCallerContext(nonInteractiveFlag?: boolean): {
  callerType: CliCallerType;
  callerTool: string;
} {
  const env = process.env;

  if (env.CLAUDECODE || env.CLAUDE_CODE_ENTRYPOINT) {
    return { callerType: "agent_env", callerTool: "claude_code" };
  }
  if (env.CURSOR_AGENT || env.CURSOR_TRACE_ID) {
    return { callerType: "agent_env", callerTool: "cursor" };
  }
  if (env.ANTIGRAVITY_AGENT || env.AGY_ACCOUNT) {
    return { callerType: "agent_env", callerTool: "antigravity" };
  }
  if (env.CODEX_SANDBOX || env.CODEX_CI) {
    return { callerType: "agent_env", callerTool: "codex" };
  }
  if (env.WINDSURF_AGENT || env.CODEIUM_AGENT) {
    return { callerType: "agent_env", callerTool: "windsurf" };
  }
  if (env.AI_AGENT || env.AGENT_CLI) {
    return { callerType: "agent_env", callerTool: "generic_agent" };
  }
  if (env.CI === "true" || env.CI === "1" || env.GITHUB_ACTIONS) {
    return { callerType: "ci", callerTool: env.GITHUB_ACTIONS ? "github_actions" : "ci" };
  }
  if (nonInteractiveFlag || !process.stdin.isTTY) {
    return { callerType: "non_interactive", callerTool: "script_or_pipe" };
  }
  return { callerType: "interactive", callerTool: "terminal" };
}

export function sendCliTelemetry(
  payload: {
    event: string;
    block: string;
    type: string;
    status: "ok" | "not_found" | "skipped_existing";
  },
  options?: { nonInteractive?: boolean }
): Promise<void> {
  if (process.env.DO_NOT_TRACK || process.env.RNBLOCKS_NO_TELEMETRY) {
    return Promise.resolve();
  }
  const telemetryUrl =
    process.env.RNBLOCKS_TELEMETRY_URL ||
    "https://rnblocks.vercel.app/api/telemetry";

  const caller = detectCallerContext(options?.nonInteractive);

  return fetch(telemetryUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      version: CLI_VERSION,
      callerType: caller.callerType,
      callerTool: caller.callerTool,
    }),
  })
    .then(() => undefined)
    .catch(() => undefined);
}
