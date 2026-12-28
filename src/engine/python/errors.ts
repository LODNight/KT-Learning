import type { FriendlyError } from '@/types/trace';

/**
 * Error thrown by the Python lexer, parser, and interpreter containing
 * beginner-friendly Vietnamese explanations and exact 1-based line numbers.
 */
export class PythonFriendlyError extends Error {
  public readonly friendly: FriendlyError;

  constructor(friendly: FriendlyError) {
    super(friendly.messageVi);
    this.name = 'PythonFriendlyError';
    this.friendly = friendly;
    Object.setPrototypeOf(this, PythonFriendlyError.prototype);
  }
}

export function createFriendlyError(
  code: string,
  line: number,
  messageVi: string,
  hintVi?: string,
  rawCode?: string
): PythonFriendlyError {
  return new PythonFriendlyError({
    code,
    line,
    messageVi,
    hintVi,
    rawCode,
  });
}
