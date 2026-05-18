/**
 * atoms/index — Single import point for all Jotai atoms.
 *
 * Atoms = raw state primitives. No logic lives here.
 * Logic lives in XState machines. Atoms are what machines write to
 * and components read from.
 */

export * from './graphAtoms'
export * from './appAtoms'
