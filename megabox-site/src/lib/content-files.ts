import { readFile } from "node:fs/promises";
import path from "node:path";

export async function readContentFile(filename: string) {
  const filePath = path.join(process.cwd(), "content", filename);
  return readFile(filePath, "utf8");
}

