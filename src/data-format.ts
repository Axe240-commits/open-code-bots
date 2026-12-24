import { say } from "./server-i18n.js";

export const DATA_FILES = ["agents.json", "teams.json"] as const;
export type DataFileName = (typeof DATA_FILES)[number];
/** Further files with a version; damage to them does not block the bots. */
export type VersionedFile = DataFileName | "runs.json" | "limits.json" | "routines.json";
type Data = Record<string, unknown>;
/** Lifts data from the version of its index to the next one. */
export type Migration = (raw: unknown) => Data;

const isObject = (value: unknown): value is Data => !!value && typeof value === "object" && !Array.isArray(value);

/** Version 0: files from before the version field, either a bare list or an object without `version`. */
const addVersion =
  (key: string): Migration =>
  (raw) =>
    Array.isArray(raw) ? { version: 1, [key]: raw } : { ...(raw as Data), version: 1 };

/** Entry n lifts version n to n + 1, so the length is the current version. Never change a released entry. */
export const MIGRATIONS: Record<VersionedFile, readonly Migration[]> = {
  "agents.json": [addVersion("agents")],
  "teams.json": [addVersion("teams")],
  "runs.json": [addVersion("runs")],
  "limits.json": [addVersion("limits")],
  "routines.json": [addVersion("routines")],
};

export const isDataFile = (label: string): label is DataFileName => (DATA_FILES as readonly string[]).includes(label);

export const isVersionedFile = (label: string): label is VersionedFile => Object.hasOwn(MIGRATIONS, label);

export const currentVersion = (label: VersionedFile): number => MIGRATIONS[label].length;

/** The version of a parsed file; fails for versions this plugin does not know. */
export function dataVersion(label: VersionedFile, raw: unknown, supported = currentVersion(label)): number {
  if (!isObject(raw) || !Object.hasOwn(raw, "version")) return 0;
  const found = raw.version;
  if (typeof found !== "number" || !Number.isSafeInteger(found) || found < 1) {
    throw new Error(say("{{label}} has an invalid version number. Nothing was changed.", { label }));
  }
  if (found > supported) {
    throw new Error(
      say("{{label}} was written by a newer version of this plugin (data version {{found}}, supported up to {{supported}}). Nothing was changed. Please update the plugin.", { label, found, supported }),
    );
  }
  return found;
}

/** Runs all missing migrations on a copy. */
export function migrateData(label: VersionedFile, raw: unknown, migrations = MIGRATIONS[label]): unknown {
  let data = structuredClone(raw);
  for (let version = dataVersion(label, raw, migrations.length); version < migrations.length; version++) {
    data = { ...migrations[version](data), version: version + 1 };
  }
  return data;
}

/** Fields of a stored object that this version does not know. */
export function unknownFields(raw: unknown, known: object, dropped: readonly string[] = []): Data {
  if (!isObject(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !Object.hasOwn(known, key) && !dropped.includes(key)));
}
