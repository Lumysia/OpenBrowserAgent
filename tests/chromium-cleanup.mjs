import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { rmSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PROFILE_PREFIX = "oba-profile-";
const REMOVE_OPTIONS = { recursive: true, force: true, maxRetries: 5 };
const leases = new Set();
let hooked = false;

export const profileRoot = () => process.env.OBA_PROFILE_DIR || tmpdir();

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function signalGroup(child, signal) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch {}
}

function reapSync() {
  for (const lease of leases) {
    signalGroup(lease.child, "SIGKILL");
    rmSync(lease.profile, { ...REMOVE_OPTIONS, retryDelay: 50 });
  }
  leases.clear();
}

function hookProcess() {
  if (hooked) return;
  hooked = true;
  process.on("exit", reapSync);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    const onSignal = () => {
      reapSync();
      process.removeListener(signal, onSignal);
      process.kill(process.pid, signal);
    };
    process.on(signal, onSignal);
  }
}

export function processTable() {
  const output = execFileSync("ps", ["-eo", "pid=,stat=,args="], {
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  return output.split("\n").flatMap((line) => {
    const match = line.match(/^\s*(\d+)\s+(\S+)\s+(.*)$/);
    return match && !match[2].startsWith("Z")
      ? [{ pid: Number(match[1]), args: match[3] }]
      : [];
  });
}

export async function sweepStaleProfiles(root = profileRoot()) {
  const stale = (await readdir(root)).flatMap((name) => {
    const owner = Number(name.match(/^oba-profile-(\d+)-/)?.[1]);
    return owner && owner !== process.pid && !isAlive(owner)
      ? [join(root, name)]
      : [];
  });
  if (!stale.length) return stale;
  for (const { pid, args } of processTable())
    if (pid !== process.pid && stale.some((dir) => args.includes(dir)))
      try {
        process.kill(pid, "SIGKILL");
      } catch {}
  await Promise.all(
    stale.map((dir) => rm(dir, { ...REMOVE_OPTIONS, retryDelay: 100 })),
  );
  return stale;
}

function hasCommand(name) {
  try {
    execFileSync("which", [name], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export const dieWithParent = () =>
  process.platform === "linux" && hasCommand("setpriv")
    ? ["setpriv", "--pdeathsig", "KILL"]
    : [];

export async function leaseProfile() {
  const root = profileRoot();
  await sweepStaleProfiles(root);
  const profile = await mkdtemp(join(root, `${PROFILE_PREFIX}${process.pid}-`));
  const lease = { profile, child: undefined, release: undefined };
  let releasing;
  lease.release = () =>
    (releasing ||= (async () => {
      const { child } = lease;
      if (child?.pid && child.exitCode === null) {
        const exited = once(child, "exit");
        signalGroup(child, "SIGTERM");
        const timer = setTimeout(() => signalGroup(child, "SIGKILL"), 3000);
        await exited;
        clearTimeout(timer);
      }
      signalGroup(child, "SIGKILL");
      await rm(profile, { ...REMOVE_OPTIONS, retryDelay: 100 });
      leases.delete(lease);
    })());
  leases.add(lease);
  hookProcess();
  return lease;
}
