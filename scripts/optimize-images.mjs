import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const TARGETS = [
  "public/assets/aistudio/bilingual-portfolio-website_f47fbb51.webp",
  "public/assets/aistudio/interactive-3d-hero-section_61c4fb48.webp",
  "public/assets/aistudio/article-management-app_e96dfb03.webp",
];

const WIDTHS = [640, 1024];

async function run() {
  for (const rel of TARGETS) {
    const srcPath = path.join(rootDir, rel);
    const meta = await sharp(srcPath).metadata();
    const ext = path.extname(srcPath);
    const base = srcPath.slice(0, -ext.length);

    for (const w of WIDTHS) {
      if (!meta.width || meta.width <= w) continue;
      const outPath = `${base}-${w}w${ext}`;
      const info = await sharp(srcPath)
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: 80, effort: 5 })
        .toFile(outPath);
      console.log(`✓ ${path.relative(rootDir, outPath)} (${info.width}x${info.height}, ${(info.size / 1024).toFixed(1)} kB)`);
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
