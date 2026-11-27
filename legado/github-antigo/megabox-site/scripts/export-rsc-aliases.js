const fs = require("node:fs");
const path = require("node:path");

const outDir = path.join(__dirname, "..", "out");

const toDotPath = (value) => value.split(path.sep).join(".");

const walkDirs = (dir, callback) => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (!entry.isDirectory()) continue;
    callback(fullPath, entry.name, dir);
    walkDirs(fullPath, callback);
  }
};

const copyAliasesForDir = (aliasDir, aliasName, parentDir) => {
  const stack = [aliasDir];
  let copied = 0;

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;

    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const sourcePath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(sourcePath);
        continue;
      }

      const rel = path.relative(aliasDir, sourcePath);
      const targetName = `${aliasName}.${toDotPath(rel)}`;
      const targetPath = path.join(parentDir, targetName);
      if (sourcePath === targetPath) continue;

      fs.copyFileSync(sourcePath, targetPath);
      copied += 1;
    }
  }

  return copied;
};

if (!fs.existsSync(outDir)) {
  console.log("[rsc-alias] out/ not found, skipping.");
  process.exit(0);
}

let totalCopied = 0;
walkDirs(outDir, (dirPath, dirName, parentDir) => {
  if (!dirName.startsWith("__next.")) return;
  totalCopied += copyAliasesForDir(dirPath, dirName, parentDir);
});

console.log(`[rsc-alias] generated ${totalCopied} alias file(s).`);

