// Square episode artwork for the podcast feed, built at import time.
// Apple wants square art of at least 1400px; sermon and series graphics are
// 16:9, so this centre-crops them. Images are cached in .imgCache, so each
// source is only processed once.
import eleventyImage from "@11ty/eleventy-img";
import {
  IMAGE_URL_PATH,
  IMAGE_OUTPUT_DIR,
  IMAGE_CACHE_OPTIONS,
  cropToRatio,
} from "./11ty.image-config.js";

const SIZE = 1400;

export async function podcastImage(src) {
  if (!src) return null;

  try {
    const stats = await eleventyImage(src, {
      widths: [SIZE],
      formats: ["jpeg"],
      transform: cropToRatio(1, 1),
      urlPath: IMAGE_URL_PATH,
      outputDir: IMAGE_OUTPUT_DIR,
      cacheOptions: IMAGE_CACHE_OPTIONS,
    });

    return stats.jpeg.at(-1).url;
  } catch (e) {
    console.warn(`[podcastImage] Failed to process "${src}": ${e.message}`);
    return null;
  }
}
