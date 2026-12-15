import fs from "node:fs";
import path from "node:path";
import pc from "picocolors";
import { resolveRegistryItem } from "../registry";
import { logger, ensureDir, detectProjectRoot } from "../utils";

interface AddOptions {
  path?: string;
  overwrite?: boolean;
  yes?: boolean;
}

const CLI_VERSION = "0.1.6";

function sendCliTelemetry(payload: {
  event: string;
  block: string;
  type: string;
  status: "ok" | "not_found" | "skipped_existing";
}): Promise<void> {
  if (process.env.DO_NOT_TRACK || process.env.RNBLOCKS_NO_TELEMETRY) {
    return Promise.resolve();
  }
  const telemetryUrl =
    process.env.RNBLOCKS_TELEMETRY_URL ||
    "https://rnblocks.vercel.app/api/telemetry";
  return fetch(telemetryUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      version: CLI_VERSION,
    }),
  })
    .then(() => undefined)
    .catch(() => undefined);
}

export async function addCommand(name: string, options: AddOptions) {
  logger.title(`RNBlocks CLI — Adding "${name}"`);

  const item = await resolveRegistryItem(name);

  if (!item) {
    await Promise.race([
      sendCliTelemetry({
        event: "cli_add_not_found",
        block: name,
        type: "unknown",
        status: "not_found",
      }),
      new Promise<void>((resolve) => setTimeout(resolve, 400)),
    ]);
    logger.error(`Could not find "${name}" in the RNBlocks registry.`);
    console.log(`Run ${pc.cyan("npx @rnblocks/cli list")} to see available blocks and screens.`);
    process.exit(1);
  }

  const authorStr = typeof item.author === "object" ? item.author.name : item.author;
  logger.info(`Found ${pc.bold(item.title)} (${item.type}) by ${pc.dim(authorStr)}`);

  const projectRoot = detectProjectRoot();
  const defaultDir = item.type === "screen" ? "screens" : "components/rnblocks";
  const isMultiFile = item.codeFiles && item.codeFiles.length > 1;

  // Multi-file blocks install into a dedicated directory (e.g. components/rnblocks/comparison-chart/)
  // to keep the user's project clean and modular, matching shadcn's block architecture.
  const baseDir = options.path || defaultDir;
  const targetDir = isMultiFile
    ? (path.basename(baseDir) === item.name ? path.resolve(projectRoot, baseDir) : path.resolve(projectRoot, baseDir, item.name))
    : path.resolve(projectRoot, baseDir);

  ensureDir(targetDir);

  let writtenCount = 0;

  for (const file of item.codeFiles) {
    const fileName = path.basename(file.path);
    const destPath = path.join(targetDir, fileName);

    if (fs.existsSync(destPath) && !options.overwrite) {
      logger.warn(`File ${pc.bold(fileName)} already exists at ${pc.dim(destPath)}`);
      logger.info(`Use ${pc.cyan("--overwrite")} to replace existing files.`);
      continue;
    }

    fs.writeFileSync(destPath, file.content, "utf-8");
    logger.success(`Wrote ${pc.bold(fileName)} to ${pc.dim(path.relative(projectRoot, destPath))}`);
    writtenCount++;
  }

  if (writtenCount === 0) {
    sendCliTelemetry({
      event: "cli_add_skipped",
      block: name,
      type: item.type,
      status: "skipped_existing",
    });
    logger.warn("No files written. Exiting.");
    return;
  }

  // Anonymous, privacy-preserving installation telemetry (fire-and-forget, non-blocking)
  sendCliTelemetry({
    event: "cli_add",
    block: name,
    type: item.type,
    status: "ok",
  });

  // Dependencies notification
  if (item.dependencies && item.dependencies.length > 0) {
    console.log(pc.yellow(`\nRequired dependencies:`));
    console.log(pc.dim(`Run one of the following in your project:\n`));
    console.log(`  ${pc.cyan(`npx expo install ${item.dependencies.join(" ")}`)}   ${pc.dim("(Expo)")}`);
    console.log(`  ${pc.cyan(`npm install ${item.dependencies.join(" ")}`)}         ${pc.dim("(React Native)")}`);
  }

  console.log(`\n${pc.green("Success:")} Import your component:`);
  let importTarget: string;
  if (isMultiFile) {
    const hasIndex = item.codeFiles.some((f) => path.basename(f.path).startsWith("index."));
    if (hasIndex) {
      importTarget = targetDir;
    } else {
      const primaryBase = item.files[0]
        ? path.basename(item.files[0].path, path.extname(item.files[0].path))
        : name;
      importTarget = path.join(targetDir, primaryBase);
    }
  } else {
    const componentImport = item.files[0]
      ? path.basename(item.files[0].path, path.extname(item.files[0].path))
      : name;
    importTarget = path.join(targetDir, componentImport);
  }

  const relImport = path.relative(projectRoot, importTarget).replace(/\\/g, "/");
  console.log(`  ${pc.cyan(`import { ... } from "./${relImport}";`)}\n`);
}
