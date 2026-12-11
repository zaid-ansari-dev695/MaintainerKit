export const EXIT_CODES = {
  SUCCESS: 0,
  BLOCKING_FAILURE: 1,
  INVALID_ARGS: 2,
  INTERNAL_ERROR: 3,
} as const;

export type ExitCode = (typeof EXIT_CODES)[keyof typeof EXIT_CODES];

export class MaintainerKitError extends Error {
  public readonly exitCode: ExitCode;
  public readonly code: string;

  constructor(message: string, exitCode: ExitCode = EXIT_CODES.INTERNAL_ERROR, code = 'MK_ERROR') {
    super(message);
    this.name = 'MaintainerKitError';
    this.exitCode = exitCode;
    this.code = code;
  }
}
