import { mkdir, writeFile } from "node:fs/promises";
import { questions, stageImageFilename } from "../core/dataset";
import { renderStage } from "../server/render-stage";
async function buildImages() {
  await mkdir("public/practice", { recursive: true });
  for (const q of questions) {
    for (let stage = 0; stage < 5; stage++) {
      const filename = `public/practice/${stageImageFilename(q, stage)}`;
      await writeFile(filename, await renderStage(q, stage));
    }
  }
}
buildImages().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
