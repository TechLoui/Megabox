const { spawn } = require("node:child_process");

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
};

patchStream(process.stdout);
patchStream(process.stderr);

const nextBin = require.resolve("next/dist/bin/next");

const child = spawn(process.execPath, [nextBin, "dev"], {
  stdio: "inherit",
  env: { ...process.env, NEXT_DISABLE_TURBOPACK: "1" },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
