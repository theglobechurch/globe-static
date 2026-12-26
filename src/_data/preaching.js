import { AssetCache } from "@11ty/eleventy-fetch";
import ent from 'ent';
import { wpPaginator } from '../_utils/wp.paginator.js';

const WP_CACHE_LENGTH = process.env.WP_CACHE_LENGTH || "1d";

export default async () => {

  if (!process.env.API_BASE) {
    console.error("🚨 Oh no! No API base url in the env…");
    return [];
  }

  let asset = new AssetCache("preaching");

  if (asset.isCacheValid(WP_CACHE_LENGTH)) {
    console.log("[ 🎤 ] Serving sermons from the cache…");
    return withSermonDate(await asset.getCachedValue());
  }

  console.log("[ 🎤 ] Fetching fresh sermons…");

  const allSermons = await wpPaginator(`${process.env.API_BASE}sermons?per_page=50`);

  allSermons.forEach((sermon) => {
    sermon.title = ent.decode(sermon.title.rendered);
    sermon.content = ent.decode(sermon.content.rendered);
    sermon.description = sermon.content;

    if (sermon.sermon_data.url) {
      sermon.sermon_data.url = sermon.sermon_data.url.replace('globe-assets.ams3.digitaloceanspaces.com', 'assets.globe.church');
    }
  });

  await asset.save(allSermons, "json");

  console.log(`[ 🎤 ] Imported ${allSermons.length} sermon recordings`);

  return withSermonDate(allSermons);
}

// The date it was preached (usually a Sunday), falling back to the publish
// date only if WordPress has no sermon date. Newest first by that date.
// Added outside the cache so cached sermons get it too.
function withSermonDate(sermons) {
  return sermons
    .map((sermon) => ({
      ...sermon,
      sermonDate: sermon.meta?.glb_sermon_date || sermon.date,
    }))
    .sort((a, b) => b.sermonDate.localeCompare(a.sermonDate));
}
