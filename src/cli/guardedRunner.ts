import type { CliInvocation, CliProcess, CliRunner, WindowInvocation, WindowStart } from './cliRunner';

/** Raised when something tries to start a program in a workspace that is not trusted. */
export class UntrustedWorkspaceError extends Error {
  constructor() {
    super('Programs cannot start in a workspace that is not trusted');
    this.name = 'UntrustedWorkspaceError';
  }
}

/**
 * Last barrier before a process: every start checks the trust again, so that a command that
 * forgets to do it cannot run anything.
 */
export class GuardedRunner implements CliRunner {
  constructor(
    private readonly inner: CliRunner,
    private readonly isTrusted: () => boolean
  ) {}

  start(invocation: CliInvocation): CliProcess {
    if (!this.isTrusted()) {
      throw new UntrustedWorkspaceError();
    }
    return this.inner.start(invocation);
  }

  open(invocation: WindowInvocation): Promise<WindowStart> {
    if (!this.isTrusted()) {
      return Promise.reject(new UntrustedWorkspaceError());
    }
    return this.inner.open(invocation);
  }
}
