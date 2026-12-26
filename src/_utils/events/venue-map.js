// Builds a static map image for a venue at build time:
// postcode → coordinates (postcodes.io) → CARTO Positron tiles stitched with sharp.
// Needs CARTO_API_KEY; without it no maps are built.
// Images are named by postcode and kept in dist/_assets/img (cached on Netlify),
// so each venue's tiles are only fetched once.
import Fetch from "@11ty/eleventy-fetch";
import sharp from "sharp";
import { existsSync, mkdirSync } from "node:fs";

const WIDTH = 600;
const HEIGHT = 240;
const ZOOM = 16;

const OUTPUT_DIR = "./dist/_assets/img/maps/";
const URL_PATH = "/_assets/img/maps/";

const STYLE = "carto-light";
const TILE_SIZE = 512;
const SCALE = 2;
const CREAM = "#f1ebe8";

const tileUrl = (x, y, key) =>
  `https://basemaps.cartocdn.com/light_all/${ZOOM}/${x}/${y}@2x.png?key=${key}`;

// One map at a time, to keep within the tile usage policy
let queue = Promise.resolve();

export function venueMap(postcode) {
  const run = queue.then(() => buildMap(postcode));
  queue = run.catch(() => {});
  return run;
}

async function buildMap(postcode) {
  const key = process.env.CARTO_API_KEY;
  if (!postcode || !key) return null;

  const filename = `${postcode.replace(/\s+/g, "").toLowerCase()}-${STYLE}-z${ZOOM}-${WIDTH}x${HEIGHT}.webp`;
  const map = { src: URL_PATH + filename, width: WIDTH, height: HEIGHT };

  if (existsSync(OUTPUT_DIR + filename)) return map;

  try {
    const coords = await geocode(postcode);
    if (!coords) return null;

    mkdirSync(OUTPUT_DIR, { recursive: true });
    await render(coords, key, OUTPUT_DIR + filename);
    console.log(`[ 🗺️  ] Built map for ${postcode}`);
    return map;
  } catch (error) {
    console.warn(`[ 🗺️  ] No map for ${postcode}: ${error.message.replaceAll(key, "***")}`);
    return null;
  }
}

async function geocode(postcode) {
  const response = await Fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`, {
    duration: "1y",
    type: "json",
  });

  const { latitude, longitude } = response.result || {};
  return latitude && longitude ? { latitude, longitude } : null;
}

async function render({ latitude, longitude }, key, path) {
  const width = WIDTH * SCALE;
  const height = HEIGHT * SCALE;

  const worldSize = TILE_SIZE * 2 ** ZOOM;
  const lat = (latitude * Math.PI) / 180;
  const centreX = ((longitude + 180) / 360) * worldSize;
  const centreY = ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * worldSize;

  const left = Math.round(centreX - width / 2);
  const top = Math.round(centreY - height / 2);

  const firstX = Math.floor(left / TILE_SIZE);
  const lastX = Math.floor((left + width - 1) / TILE_SIZE);
  const firstY = Math.floor(top / TILE_SIZE);
  const lastY = Math.floor((top + height - 1) / TILE_SIZE);

  const composites = [];
  for (let x = firstX; x <= lastX; x++) {
    for (let y = firstY; y <= lastY; y++) {
      const input = await Fetch(tileUrl(x, y, key), { duration: "30d", type: "buffer" });
      composites.push({ input, left: (x - firstX) * TILE_SIZE, top: (y - firstY) * TILE_SIZE });
    }
  }

  const stitched = await sharp({
    create: {
      width: (lastX - firstX + 1) * TILE_SIZE,
      height: (lastY - firstY + 1) * TILE_SIZE,
      channels: 3,
      background: CREAM,
    },
  })
    .composite(composites)
    .png()
    .toBuffer();

  await sharp(stitched)
    .extract({ left: left - firstX * TILE_SIZE, top: top - firstY * TILE_SIZE, width, height })
    .tint(CREAM)
    .webp({ quality: 80 })
    .toFile(path);
}
