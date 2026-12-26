import {
  closeSync,
  existsSync,
  linkSync,
  mkdirSync,
  openSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import type { OutputRow } from "./report.ts";

/**
 * Streams a JSON array to a private temporary file, then publishes it without
 * replacing an existing report. A failed benchmark leaves no partial rows file.
 */
export class RowOutput {
  private readonly temp: string;
  private readonly fd: number;
  private count = 0;
  private closed = false;

  constructor(private readonly directory: string) {
    mkdirSync(directory, { recursive: true });
    this.temp = path.join(
      directory,
      `.rows-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.tmp`,
    );
    this.fd = openSync(this.temp, "wx");
    try {
      writeFileSync(this.fd, "[");
    } catch (error) {
      closeSync(this.fd);
      rmSync(this.temp, { force: true });
      throw error;
    }
  }

  append(row: OutputRow) {
    if (this.closed) throw new Error("Rows output is already closed");
    const text = JSON.stringify(row, null, 1)
      .split("\n")
      .map((line) => " " + line)
      .join("\n");
    writeFileSync(this.fd, (this.count++ ? ",\n" : "\n") + text);
  }

  publish(filename: string): string {
    if (this.closed) throw new Error("Rows output is already closed");
    const target = path.resolve(this.directory, filename);
    if (path.dirname(target) !== path.resolve(this.directory))
      throw new Error("Rows filename must stay in the output directory");
    writeFileSync(this.fd, this.count ? "\n]\n" : "]\n");
    closeSync(this.fd);
    this.closed = true;
    if (existsSync(target)) {
      rmSync(this.temp, { force: true });
      throw new Error(`Refusing to overwrite ${target}`);
    }
    try {
      // link() atomically refuses a competing file with the same final name.
      linkSync(this.temp, target);
      rmSync(this.temp, { force: true });
      return target;
    } catch (error) {
      rmSync(this.temp, { force: true });
      throw error;
    }
  }

  abort() {
    if (!this.closed) {
      closeSync(this.fd);
      this.closed = true;
    }
    rmSync(this.temp, { force: true });
  }
}
