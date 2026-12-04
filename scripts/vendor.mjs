import { mkdir, copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
await mkdir("public/vendor", { recursive: true });
await copyFile(
  require.resolve("@techstark/opencv-js"),
  "public/vendor/opencv.js",
);
