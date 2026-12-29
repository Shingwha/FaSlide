/**
 * Format generation shared by the authoring Presentation, DeckDoc and Scene.
 * Only bumped when their serialized shape changes incompatibly.
 */
export const SCHEMA_VERSION = 1 as const;
export type SchemaVersion = typeof SCHEMA_VERSION;
