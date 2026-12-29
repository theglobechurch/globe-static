import eleventyImage, { generateHTML } from "@11ty/eleventy-img";
import {
  IMAGE_URL_PATH,
  IMAGE_OUTPUT_DIR,
  IMAGE_CACHE_OPTIONS,
  PLACEHOLDER_IMAGE_PATH,
  SOCIAL_IMAGE_FALLBACK_URL,
  cropToRatio,
} from "./11ty.image-config.js";

// Builds the responsive <picture>/<img> markup for a single source image.
// Split out from the `rwdImg` shortcode so it can be retried against a
// local placeholder if the original `src` (often a remote WordPress URL)
// fails to process.
async function buildRwdImg(src, alt, widths, cssClasses, sizes, lazy, aspectRatio, fetchPriority, avif) {
  let imgWidths = widths;
  let filepath = src;

  // Liquid doesn't like sending through arrays… if we get a string
  // where it should be an array… assume that it will be comma seperated
  if (typeof imgWidths === 'string' || imgWidths instanceof String) {
    imgWidths = imgWidths.split(',');
  }

  // If an aspectRatio supplied we're going to precrop it to the
  // given size… We'll then use this image to generate all the other
  // images from.
  if (aspectRatio !== null) {
    if (typeof aspectRatio === 'string' || aspectRatio instanceof String) {
      aspectRatio = aspectRatio.split(':');
    }
    const [ratioW, ratioH] = aspectRatio;
    const cropOptions = {
      // We want to get the data rather than a <picture> tag
      returnType: "object",
      outputDir: "./dist/_assets/img/ratio/",

      // We just want one here, default is to output webp too
      formats: ["jpg"],

      cacheOptions: {
        duration: "2y",
        directory: ".imgCache/cropped",
        removeUrlQueryParams: false,
      },
      transform: cropToRatio(ratioW, ratioH),
    };

    const cropped = await eleventyImage(src, cropOptions);
    filepath = Object.values(cropped)[0]?.[0]?.outputPath;
  }

  // Note: we build the HTML with `generateHTML()` below rather than
  // passing `returnType: "html"` here, because eleventy-img skips its
  // normal HTML-building step for statsOnly results (which is what
  // `transformOnRequest` produces) and would otherwise hand back the
  // raw stats object instead of a string.
  let stats = await eleventyImage(filepath, {
    widths: imgWidths,
    urlPath: IMAGE_URL_PATH,
    outputDir: IMAGE_OUTPUT_DIR,
    formats: avif ? ['avif', 'webp', 'jpg'] : ['webp', 'jpg'],
    cacheOptions: IMAGE_CACHE_OPTIONS,

    // Defer the (expensive) multi-width/multi-format generation until
    // the browser requests the image, instead of doing it eagerly on
    // every dev build. Not applied to the aspect-ratio crop step above,
    // which needs a real file on disk for this call to read from.
    transformOnRequest: process.env.ELEVENTY_RUN_MODE === "serve",
  });

  const attributes = {
    "eleventy:ignore": "",
    alt,
    sizes,
    class: cssClasses,
    loading: lazy ? "lazy" : "eager",
    decoding: "async",
  };

  // For the LCP image: lets the browser fetch it ahead of other images.
  if (fetchPriority) {
    attributes.fetchpriority = fetchPriority;
  }

  return generateHTML(stats, attributes);
}

export const asyncShortcodes = {
  socialImg: async function (filepath) {
    if (!filepath || filepath === "false") {
      return false
    }

    let options = {
      formats: ["jpeg"],
      widths: [1200],
      urlPath: IMAGE_URL_PATH,
      outputDir: IMAGE_OUTPUT_DIR,
      cacheOptions: IMAGE_CACHE_OPTIONS,
      transformOnRequest: process.env.ELEVENTY_RUN_MODE === "serve",
    }

    try {
      let metadata = await eleventyImage(filepath, options);
      let data = metadata.jpeg[metadata.jpeg.length - 1];
      return data.url;
    } catch (e) {
      console.warn(`[socialImg] Failed to process "${filepath}": ${e.message}. Falling back to the default social image.`);
      return SOCIAL_IMAGE_FALLBACK_URL;
    }
  },

  rwdImg: async function (
    src,
    alt,
    widths,
    cssClasses = "",
    sizes = "(min-width: 22em) 30vw, 100vw",
    lazy = true,
    aspectRatio = null,
    fetchPriority = null
  ) {
    // AVIF is slow to encode, so it's kept to the homepage, the page whose load speed is measured
    const avif = this.page?.url === "/";

    if (!src) {
      return buildRwdImg(PLACEHOLDER_IMAGE_PATH, alt, widths, cssClasses, sizes, lazy, aspectRatio, fetchPriority, avif);
    }

    try {
      return await buildRwdImg(src, alt, widths, cssClasses, sizes, lazy, aspectRatio, fetchPriority, avif);
    } catch (e) {
      console.warn(`[rwdImg] Failed to process "${src}": ${e.message}. Falling back to a placeholder image.`);
      return buildRwdImg(PLACEHOLDER_IMAGE_PATH, alt, widths, cssClasses, sizes, lazy, aspectRatio, fetchPriority, avif);
    }
  },
}
