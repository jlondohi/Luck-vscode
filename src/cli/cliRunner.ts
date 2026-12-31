import { spawn } from 'node:child_process';
import { childEnvironment, windowEnvironment } from './childEnvironment';

/** A program to start: the arguments are always separate and never go through a shell. */
export interface CliInvocation {
  readonly executable: string;
  readonly args: readonly string[];
  /** Working directory of the program. */
  readonly cwd: string;
  /** Forces the end of the program after this time. Only for calls that change nothing. */
  readonly timeoutMs?: number;
  /** The arguments ask the program to read a stop request from its standard input. */
  readonly stopOnInput?: boolean;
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
  /**
   * Asks the program to stop, as Ctrl+C does. Without `stopOnInput`, on Windows it ends at once and
   * without a summary.
   */
  interrupt(): void;
  /** Ends the program at once, without a summary: what it executed stays unknown. */
  terminate(): void;
}

/** A program with a window, which outlives the one that starts it. */
export interface WindowInvocation {
  readonly executable: string;
  readonly args: readonly string[];
  readonly cwd: string;
  /** After this time without an end, the window is considered open. */
  readonly waitMs: number;
  /** The text that the program reads from its standard input, in UTF-8. */
  readonly input?: string;
}

/** What is known of a program with a window soon after it started. */
export type WindowStart = { readonly isOpen: true } | { readonly isOpen: false; readonly code: number | null };

/** Boundary with the public command line of LUCK; the tests replace it. */
export interface CliRunner {
  start(invocation: CliInvocation): CliProcess;
  /** Starts a program that belongs to the user from then on. Rejects only when it could not be started. */
  open(invocation: WindowInvocation): Promise<WindowStart>;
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

/** Runs the command line as a child process. */
export class ProcessRunner implements CliRunner {
  /** `extraVariables` returns the names that the user allows besides the ones of the contract. */
  constructor(private readonly extraVariables: () => readonly string[] = () => []) {}

  start(invocation: CliInvocation): CliProcess {
    const child = spawn(invocation.executable, invocation.args, {
      cwd: invocation.cwd,
      env: childEnvironment(process.env, process.platform, this.extraVariables()),
      shell: false,
      windowsHide: true,
      stdio: [invocation.stopOnInput === true ? 'pipe' : 'ignore', 'pipe', 'pipe']
    });
    child.stdin?.on('error', () => {
      // The program ended before it read the request: `finished` tells how.
    });
    const stdout = new TailBuffer();
    const stderr = new TailBuffer();
    child.stdout?.on('data', (chunk: Buffer) => {
      stdout.add(chunk);
    });
    child.stderr?.on('data', (chunk: Buffer) => {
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
        if (child.stdin === null) {
          child.kill('SIGINT');
        } else if (child.stdin.writable) {
          child.stdin.write('stop\n');
        }
      },
      terminate: () => {
        child.kill('SIGKILL');
      }
    };
  }

  open({ executable, args, cwd, waitMs, input }: WindowInvocation): Promise<WindowStart> {
    // Without "windowsHide", which can hide the window too: a detached program gets no console.
    const child = spawn(executable, args, {
      cwd, env: windowEnvironment(process.env, process.platform, this.extraVariables()), shell: false, detached: true,
      stdio: [input === undefined ? 'ignore' : 'pipe', 'ignore', 'ignore']
    });
    child.unref();
    child.stdin?.on('error', () => {
      // The program ended before it read the text: its exit code tells it.
    });
    child.stdin?.end(input, 'utf8');
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        resolve({ isOpen: true });
      }, waitMs);
      child.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        resolve({ isOpen: false, code });
      });
    });
  }
}
