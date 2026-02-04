const path = require("node:path");
const readline = require("node:readline");

const patchStream = (stream) => {
  if (!stream) return;
  if (!stream.columns || stream.columns <= 0) {
    Object.defineProperty(stream, "columns", { value: 120 });
  }
  if (!stream.rows || stream.rows <= 0) {
    Object.defineProperty(stream, "rows", { value: 40 });
  }

  // Some terminals/shells (especially on Windows) can expose streams without TTY helpers.
  // Next's spinner assumes these exist. We patch them to avoid crashing the build.
  if (!stream.isTTY) {
    Object.defineProperty(stream, "isTTY", { value: true });
  }
  if (typeof stream.clearLine !== "function") {
    stream.clearLine = (dir = 0) => {
      try {
        readline.clearLine(stream, dir);
      } catch {
        // noop
      }
    };
  }
  if (typeof stream.cursorTo !== "function") {
    stream.cursorTo = (x = 0, y) => {
      try {
        readline.cursorTo(stream, x, y);
      } catch {
        // noop
      }
    };
  }
  if (typeof stream.moveCursor !== "function") {
    stream.moveCursor = (dx = 0, dy = 0) => {
      try {
        readline.moveCursor(stream, dx, dy);
      } catch {
        // noop
      }
    };
  }
  if (typeof stream.clearScreenDown !== "function") {
    stream.clearScreenDown = () => {
      try {
        readline.clearScreenDown(stream);
      } catch {
        // noop
      }
    };
  }
};

patchStream(process.stdout);
patchStream(process.stderr);

const originalRepeat = String.prototype.repeat;
String.prototype.repeat = function repeatSafe(count) {
  const safeCount = Number.isFinite(count) && count > 0 ? count : 0;
  return originalRepeat.call(this, safeCount);
};

// Reduce terminal spinner issues in some environments.
process.env.CI = process.env.CI || "1";

const nextBin = require.resolve("next/dist/bin/next");
process.argv = ["node", path.resolve(nextBin), "build"];
require(nextBin);

