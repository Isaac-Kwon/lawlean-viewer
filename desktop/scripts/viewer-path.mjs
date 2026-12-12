// The viewer checkout that holds this shell; LAWLEAN_VIEWER overrides it.
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const gui = join(dirname(fileURLToPath(import.meta.url)), "..");

export const viewerPath = () => resolve(process.env.LAWLEAN_VIEWER ?? join(gui, ".."));
