import { spawn } from 'node:child_process';

/** A program to start: the arguments are always separate and never go through a shell. */
export interface CliInvocation {
  readonly executable: string;
  readonly args: readonly string[];
  /** Working directory of the program. */
  readonly cwd: string;
  /** Forces the end of the program after this time. Only for calls that change nothing. */
  readonly timeoutMs?: number;
}

/** How a program ended. */
export interface CliExit {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
  readonly stdout: Uint8Array;
  readonly stderr: Uint8Array;
  readonly timedOut: boolean;
}

/** A program that was started. */
export interface CliProcess {
  /** Rejects only when the program could not be started. */
  readonly finished: Promise<CliExit>;
  /** Asks the program to stop, as Ctrl+C does. On Windows it ends at once. */
  interrupt(): void;
}

/** Boundary with the public command line of LUCK; the tests replace it. */
export interface CliRunner {
  start(invocation: CliInvocation): CliProcess;
}

/** The end of the output holds the error, so the beginning is what is dropped. */
const maxOutputBytes = 1024 * 1024;

class TailBuffer {
  private chunks: Buffer[] = [];
  private size = 0;

  add(chunk: Buffer): void {
    this.chunks.push(chunk);
    this.size += chunk.length;
    if (this.size > 2 * maxOutputBytes) {
      this.chunks = [this.read()];
      this.size = maxOutputBytes;
    }
  }

  read(): Buffer {
    return Buffer.concat(this.chunks).subarray(-maxOutputBytes);
  }
}

/** Returns the environment for the program, without what VS Code adds for its own processes. */
export function childEnvironment(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(source).filter(([name]) => !/^(ELECTRON_|VSCODE_|NODE_OPTIONS$)/i.test(name))
  );
}

/** Runs the command line as a child process. */
export class ProcessRunner implements CliRunner {
  start(invocation: CliInvocation): CliProcess {
    const child = spawn(invocation.executable, invocation.args, {
      cwd: invocation.cwd,
      env: childEnvironment(process.env),
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const stdout = new TailBuffer();
    const stderr = new TailBuffer();
    child.stdout.on('data', (chunk: Buffer) => {
      stdout.add(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr.add(chunk);
    });
    let timedOut = false;
    const timer =
      invocation.timeoutMs === undefined
        ? undefined
        : setTimeout(() => {
            timedOut = true;
            child.kill('SIGKILL');
          }, invocation.timeoutMs);
    const finished = new Promise<CliExit>((resolve, reject) => {
      child.once('error', (error) => {
        // Also emitted when a signal cannot be sent: then the program is still running.
        if (child.pid === undefined) {
          clearTimeout(timer);
          reject(error);
        }
      });
      child.once('close', (code, signal) => {
        clearTimeout(timer);
        resolve({ code, signal, stdout: stdout.read(), stderr: stderr.read(), timedOut });
      });
    });
    return {
      finished,
      interrupt: () => {
        child.kill('SIGINT');
      }
    };
  }
}
