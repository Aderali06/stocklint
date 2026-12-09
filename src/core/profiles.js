import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const profilesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "profiles");

export function listProfiles() {
  return readdirSync(profilesDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(profilesDir, f), "utf8")));
}

export function loadProfile(id) {
  const profile = listProfiles().find((p) => p.id === id);
  if (!profile) {
    const known = listProfiles().map((p) => p.id).join(", ");
    throw new Error(`Unknown platform "${id}". Known platforms: ${known}`);
  }
  return profile;
}
