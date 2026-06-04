import { execSync, spawnSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

export interface CloneResult {
  localPath: string;
  isTemp: boolean;
  repoName: string;
}

export function isGitHubUrl(input: string): boolean {
  return /^https?:\/\/github\.com\/.+\/.+/.test(input) ||
    /^github\.com\/.+\/.+/.test(input) ||
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(input);
}

export function isLocalPath(input: string): boolean {
  return fs.existsSync(input) && fs.statSync(input).isDirectory();
}

export function normalizeGitHubUrl(input: string): string {
  if (input.startsWith("http")) return input.replace(/\.git$/, "");
  if (input.startsWith("github.com")) return `https://${input}`;
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(input)) {
    return `https://github.com/${input}`;
  }
  return input;
}

export function cloneRepo(gitUrl: string, verbose = false): CloneResult {
  const url = normalizeGitHubUrl(gitUrl);
  const repoName = url.split("/").slice(-2).join("-").replace(/[^a-zA-Z0-9-]/g, "-");
  const tmpDir = path.join(os.tmpdir(), `codebase-chat-${repoName}-${Date.now()}`);

  if (verbose) process.stderr.write(`\n  Cloning ${url} → ${tmpDir}\n`);

  const result = spawnSync(
    "git",
    ["clone", "--depth=1", "--single-branch", url, tmpDir],
    { stdio: verbose ? "inherit" : "ignore" }
  );

  if (result.status !== 0) {
    throw new Error(`Failed to clone repository: ${url}\nMake sure git is installed and the repo is public.`);
  }

  return { localPath: tmpDir, isTemp: true, repoName };
}

export function cleanupTemp(tmpPath: string): void {
  try {
    fs.rmSync(tmpPath, { recursive: true, force: true });
  } catch {
    // best effort
  }
}

export function resolveTarget(input: string): CloneResult {
  if (isLocalPath(input)) {
    const repoName = path.basename(path.resolve(input));
    return { localPath: path.resolve(input), isTemp: false, repoName };
  }

  if (isGitHubUrl(input)) {
    return cloneRepo(input);
  }

  throw new Error(
    `"${input}" is not a valid local path or GitHub URL.\n` +
    `Examples:\n` +
    `  codebase-chat https://github.com/user/repo\n` +
    `  codebase-chat user/repo\n` +
    `  codebase-chat /path/to/local/project`
  );
}
