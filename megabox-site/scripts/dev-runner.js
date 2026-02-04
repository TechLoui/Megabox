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
  if (!stream.isTTY) {
    Object.defineProperty(stream, "isTTY", { value: true });
  }
  // Next's spinner expects TTY-style methods when isTTY is true. Some shells
  // expose streams without these helpers, which can crash `next dev`/`next build`.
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

const nextBin = require.resolve("next/dist/bin/next");
process.env.NEXT_DISABLE_TURBOPACK = "1";

process.argv = ["node", path.resolve(nextBin), "dev"];
require(nextBin);
