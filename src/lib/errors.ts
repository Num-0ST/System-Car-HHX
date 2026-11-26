/** Validation error. Param values starting with "@" are translated as dictionary keys. */
export class FormError extends Error {
  constructor(public key: string, public params?: Record<string, string | number>) {
    super(key);
  }
}
