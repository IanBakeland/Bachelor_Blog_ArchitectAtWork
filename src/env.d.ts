declare namespace App {
  interface Locals {
    /** Set by middleware from the session cookie (Phase 3). Undefined until then. */
    user?: import('./lib/types').SessionUser | null;
  }
}
