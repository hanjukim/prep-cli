import type { CommandFn } from "./types.ts";

/**
 * Runs one of the commands `prep upgrade` updates prep's clone with
 * (docs/adr/0033). Beside `pass.ts`, this is the only module in prep that
 * starts a process, and a test holds it to that.
 *
 * The command's streams are the terminal's own, so git and bun speak for
 * themselves: what arrived, and why a command failed, is theirs to say. It
 * runs without a shell, from the fixed argv upgrade holds.
 */
export const spawnCommand: CommandFn = async (argv, cwd) => {
  try {
    return await Bun.spawn([...argv], { cwd, stdin: "inherit", stdout: "inherit", stderr: "inherit" })
      .exited;
  } catch {
    // The binary is not on PATH. A shell says 127 for the same thing.
    return 127;
  }
};
