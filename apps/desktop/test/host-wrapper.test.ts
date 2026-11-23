import type { Subprocess } from "bun";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HOST_WRAPPER } from "../src/bun/host";

let dir: string;
const children: Subprocess[] = [];
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "eta-wrapper-"));
});
afterEach(async () => {
  for (const child of children.splice(0)) {
    if (child.exitCode === null && child.signalCode === null)
      child.kill("SIGKILL");
    await child.exited;
  }
  await rm(dir, { recursive: true, force: true, maxRetries: 5 });
});

const until = async (ready: () => Promise<boolean>) => {
  const deadline = Date.now() + 10_000;
  while (!(await ready())) {
    if (Date.now() > deadline) throw new Error("timed out");
    await Bun.sleep(20);
  }
};

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

async function fixture() {
  const wrapper = join(dir, "wrapper.ts");
  const fake = join(dir, "host.ts");
  const summary = join(dir, "summary");
  const gone = join(dir, "gone");
  const pipe =
    process.platform === "win32"
      ? `\\\\.\\pipe\\eta-wrapper-${randomBytes(12).toString("hex")}`
      : undefined;
  await writeFile(wrapper, HOST_WRAPPER);
  await writeFile(
    fake,
    `
    const stop = async () => {
      await Bun.write(${JSON.stringify(gone)}, "stopped");
      process.exit(0);
    };
    process.on("SIGTERM", stop);
    if (process.env.TOUKO_STOP_PIPE) {
      const { createServer } = await import("node:net");
      const server = createServer(socket => {
        socket.on("data", stop);
        socket.on("error", () => {});
      });
      await new Promise(resolve => server.listen(process.env.TOUKO_STOP_PIPE, resolve));
    }
    console.log(JSON.stringify({ port: 1, pid: process.pid }));
    setInterval(() => {}, 1000);
  `,
  );
  const env = {
    ...process.env,
    TOUKO_DESKTOP_SUMMARY: summary,
    ...(pipe === undefined ? {} : { TOUKO_STOP_PIPE: pipe }),
  };
  return { wrapper, fake, summary, gone, pipe, env };
}

describe("the host's wrapper", () => {
  it("waits for a host stopped through the platform's stop mechanism", async () => {
    const { wrapper, fake, summary, gone, pipe, env } = await fixture();
    const child = Bun.spawn(
      [process.execPath, wrapper, process.execPath, fake],
      { env, stdout: "ignore", stderr: "ignore" },
    );
    children.push(child);
    await until(() => Bun.file(summary).exists());
    if (pipe === undefined) child.kill("SIGTERM");
    else
      await new Promise<void>((resolve, reject) => {
        const socket = connect(pipe, () => socket.end("stop\n", resolve));
        socket.on("error", reject);
      });
    expect(await child.exited).toBe(0);
    expect(await Bun.file(gone).text()).toBe("stopped");
  });

  it("leaves no host running when the shell is killed outright", async () => {
    const { wrapper, fake, summary, gone, pipe } = await fixture();
    const shell = join(dir, "shell.ts");
    await writeFile(
      shell,
      `
      Bun.spawn(${JSON.stringify([process.execPath, wrapper, process.execPath, fake])}, {
        env: { ...process.env, TOUKO_DESKTOP_SUMMARY: ${JSON.stringify(summary)}, TOUKO_STOP_PIPE: ${JSON.stringify(pipe ?? "")} }, stdout: "ignore", stderr: "ignore",
      });
      setInterval(() => {}, 1000);
    `,
    );
    const outer = Bun.spawn([process.execPath, shell], {
      stdout: "ignore",
      stderr: "ignore",
    });
    children.push(outer);
    await until(() => Bun.file(summary).exists());
    const { pid } = (await Bun.file(summary).json()) as { pid: number };
    outer.kill("SIGKILL");
    await outer.exited;
    await until(async () => !alive(pid));
    // Windows terminates the process job; POSIX lets the wrapper stop its host gracefully.
    if (process.platform !== "win32")
      expect(await Bun.file(gone).text()).toBe("stopped");
  });
});
