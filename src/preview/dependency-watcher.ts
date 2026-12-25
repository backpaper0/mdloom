import {
  existsSync,
  type FSWatcher,
  realpathSync,
  statSync,
  watch,
} from "node:fs";
import { dirname, resolve } from "node:path";

/** Groups the burst of events a single save produces into one check. */
const SETTLE_MS = 80;

/** Identifies a file's content cheaply. A missing file has its own value. */
function fingerprint(path: string): string {
  try {
    const { ino, size, mtimeMs } = statSync(path);
    return `${ino}:${size}:${mtimeMs}`;
  } catch {
    return "missing";
  }
}

/** The directory to watch for `path`: its parent, or the closest existing ancestor. */
function closestDirectory(path: string): string {
  let dir = dirname(path);
  while (!existsSync(dir) && dirname(dir) !== dir) {
    dir = dirname(dir);
  }
  return dir;
}

/**
 * Tells when any file of a changing set of dependencies differs from what was
 * last read.
 *
 * It watches directories rather than the files themselves: editors often save
 * by replacing the file, which silently detaches a watcher from it, and a file
 * that doesn't exist yet can't be watched at all. Directory events are only a
 * hint to compare fingerprints, so unrelated files in the same directory never
 * cause a change.
 */
export class DependencyWatcher {
  /** Dependency path -> its fingerprint from just before it was read. */
  #known = new Map<string, string>();
  /** Dependencies recorded since the last `beginRead`. */
  #seen = new Set<string>();
  /** Keyed by path and inode, so a re-created directory gets a new watcher. */
  readonly #watchers = new Map<string, FSWatcher>();
  #timer: NodeJS.Timeout | undefined;
  #closed = false;
  #warned = false;

  constructor(
    private readonly onChange: () => void,
    private readonly onWarning: (message: string) => void,
  ) {}

  /** Call before re-reading the dependencies. */
  beginRead(): void {
    this.#seen = new Set();
    for (const path of this.#known.keys()) {
      this.#known.set(path, fingerprint(path));
    }
  }

  /** Records a dependency. Call just before reading it. */
  add(path: string): void {
    const absolute = resolve(path);
    this.#seen.add(absolute);
    if (!this.#known.has(absolute)) {
      this.#known.set(absolute, fingerprint(absolute));
    }
  }

  /**
   * Call after reading. If the read failed midway (`complete` is false), the
   * earlier dependencies are kept, since the failure may have hidden them.
   * Changes made while reading are reported right away.
   */
  endRead(complete: boolean): void {
    if (complete) {
      for (const path of this.#known.keys()) {
        if (!this.#seen.has(path)) {
          this.#known.delete(path);
        }
      }
    }
    this.#check();
  }

  close(): void {
    this.#closed = true;
    clearTimeout(this.#timer);
    for (const watcher of this.#watchers.values()) {
      watcher.close();
    }
    this.#watchers.clear();
  }

  #scheduleCheck(): void {
    if (this.#closed || this.#timer) {
      return;
    }
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      this.#check();
    }, SETTLE_MS);
  }

  #check(): void {
    if (this.#closed) {
      return;
    }
    // Watchers first: a change after this point raises an event, and one
    // before it shows up in the comparison below.
    this.#syncWatchers();
    for (const [path, known] of this.#known) {
      if (fingerprint(path) !== known) {
        this.onChange();
        return;
      }
    }
  }

  #syncWatchers(): void {
    const wanted = new Map<string, string>();
    const want = (path: string) => {
      const dir = closestDirectory(path);
      try {
        wanted.set(`${statSync(dir).ino}:${dir}`, dir);
      } catch {
        // Removed in the meantime; its parent's event brings us back here.
      }
    };
    for (const path of this.#known.keys()) {
      want(path);
      try {
        // A symlink's target can change without touching the link's directory.
        want(realpathSync(path));
      } catch {
        // Missing file: the closest existing directory is enough.
      }
    }

    for (const [key, watcher] of this.#watchers) {
      if (!wanted.has(key)) {
        watcher.close();
        this.#watchers.delete(key);
      }
    }
    for (const [key, dir] of wanted) {
      if (this.#watchers.has(key)) {
        continue;
      }
      try {
        const watcher = watch(dir, () => this.#scheduleCheck());
        watcher.on("error", () => {
          watcher.close();
          this.#watchers.delete(key);
          this.#scheduleCheck();
        });
        this.#watchers.set(key, watcher);
      } catch (error) {
        if (!this.#warned) {
          this.#warned = true;
          this.onWarning(
            `cannot watch "${dir}" for changes: ${(error as Error).message}`,
          );
        }
      }
    }
  }
}
