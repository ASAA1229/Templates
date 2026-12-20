import { createHash } from "node:crypto";
import { copyFile, lstat, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { conflict, notFound } from "../../lib/errors.js";

/** Regular files of a project folder, keyed by posix path; skips VCS, dependency and platform folders. */
export async function readCurrentFiles(root: string): Promise<Map<string, Buffer>> {
  const files = new Map<string, Buffer>();
  const walk = async (dir: string, relative: string) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (!relative && [".git", ".asaa", "node_modules"].includes(entry.name)) continue;
      const rel = relative ? `${relative}/${entry.name}` : entry.name;
      const full = path.join(dir, entry.name);
      const stats = await lstat(full);
      if (stats.isSymbolicLink()) throw conflict(`"${rel}" is a symbolic link; updates are refused.`);
      if (stats.isDirectory()) await walk(full, rel);
      else if (stats.isFile()) files.set(rel, await readFile(full));
    }
  };
  await walk(root, "");
  return files;
}

export interface UpdateChange {
  path: string;
  action: "unchanged" | "update" | "add" | "remove" | "conflict";
}

/** Backups live under this folder of the project; each has a sibling `<name>.json` record of what changed. */
export const BACKUP_ROOT = ".asaa/backups";
const BACKUP_NAME = /^[0-9TZ-]{10,40}-to-\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]{1,40})?$/;

export interface BackupRecord {
  schemaVersion: 1;
  fromVersion: string;
  toVersion: string;
  createdAt: string;
  rolledBackAt: string | null;
  /** Every applied change with the SHA-256 of the content the update wrote (null for removals). */
  changes: { path: string; action: "update" | "add" | "remove"; sha256: string | null }[];
}

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

/** `.asaa/backups/<name>` -> name, or null when the reference is not a backup this platform could have written. */
export function backupName(reference: string): string | null {
  const prefix = `${BACKUP_ROOT}/`;
  if (!reference.startsWith(prefix)) return null;
  const name = reference.slice(prefix.length);
  return BACKUP_NAME.test(name) ? name : null;
}

/**
 * Write the safe subset of an update plan. Conflicts are never touched; every file that is replaced or
 * removed is first copied to <backup>/ inside the project, and <backup>.json records each change with
 * the hash of what was written, so rollbackChanges can undo it exactly.
 */
export async function applyChanges(
  directory: string,
  backup: string,
  changes: UpdateChange[],
  target: Map<string, Buffer>,
  record?: Omit<BackupRecord, "schemaVersion" | "changes" | "rolledBackAt">,
): Promise<{ applied: string[]; skipped: string[] }> {
  const applied: string[] = [];
  const skipped: string[] = [];
  const written: BackupRecord["changes"] = [];
  for (const change of changes) {
    if (change.action === "conflict") skipped.push(change.path);
    if (change.action !== "update" && change.action !== "add" && change.action !== "remove") continue;
    const segments = change.path.split("/");
    const file = path.join(directory, ...segments);
    if (change.action !== "add") {
      const backupPath = path.join(directory, ...backup.split("/"), ...segments);
      await mkdir(path.dirname(backupPath), { recursive: true });
      await copyFile(file, backupPath);
    }
    if (change.action === "remove") await rm(file, { force: true });
    else {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, target.get(change.path)!);
    }
    applied.push(change.path);
    written.push({
      path: change.path,
      action: change.action,
      sha256: change.action === "remove" ? null : sha256(target.get(change.path)!),
    });
  }
  if (record) {
    const file = path.join(directory, ...`${backup}.json`.split("/"));
    await mkdir(path.dirname(file), { recursive: true });
    const body: BackupRecord = { schemaVersion: 1, ...record, rolledBackAt: null, changes: written };
    await writeFile(file, `${JSON.stringify(body, null, 2)}\n`);
  }
  return { applied, skipped };
}

async function readIfFile(file: string): Promise<Buffer | null> {
  const stats = await lstat(file).catch(() => null);
  if (!stats) return null;
  if (!stats.isFile()) throw conflict(`"${file}" is not a regular file; rollback is refused.`);
  return readFile(file);
}

/**
 * Undo an applied update from its backup (TPL-PUB-06). A file is restored only while it still holds exactly
 * what the update wrote (or, for removals, is still absent); anything changed since is reported as a conflict
 * and left alone, so a rollback never destroys work done after the update.
 */
export async function rollbackChanges(
  directory: string,
  reference: string,
  now: Date,
): Promise<{ record: BackupRecord; restored: string[]; conflicts: string[] }> {
  const name = backupName(reference);
  if (!name) throw notFound("Backup");
  const recordFile = path.join(directory, ...BACKUP_ROOT.split("/"), `${name}.json`);
  const raw = await readIfFile(recordFile);
  if (!raw) throw notFound("Backup");
  const record = JSON.parse(raw.toString("utf8")) as BackupRecord;
  if (record.schemaVersion !== 1 || !Array.isArray(record.changes))
    throw conflict("The backup record is not readable.");
  if (record.rolledBackAt) throw conflict(`This update was already rolled back at ${record.rolledBackAt}.`);
  const restored: string[] = [];
  const conflicts: string[] = [];
  for (const change of [...record.changes].reverse()) {
    const segments = change.path.split("/");
    if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
      conflicts.push(change.path);
      continue;
    }
    const file = path.join(directory, ...segments);
    const saved = path.join(directory, ...BACKUP_ROOT.split("/"), name, ...segments);
    const current = await readIfFile(file);
    const untouched =
      change.action === "remove" ? current === null : current !== null && sha256(current) === change.sha256;
    if (!untouched) {
      conflicts.push(change.path);
      continue;
    }
    if (change.action === "add") {
      await rm(file, { force: true });
    } else {
      if (!(await readIfFile(saved))) {
        conflicts.push(change.path);
        continue;
      }
      await mkdir(path.dirname(file), { recursive: true });
      await copyFile(saved, file);
    }
    restored.push(change.path);
  }
  const updated: BackupRecord = { ...record, rolledBackAt: now.toISOString() };
  await writeFile(recordFile, `${JSON.stringify(updated, null, 2)}\n`);
  return { record: updated, restored: restored.reverse(), conflicts: conflicts.reverse() };
}
