import { AssetCache } from "@11ty/eleventy-fetch";
import ent from 'ent';
import striptags from 'striptags';
import { wpPaginator } from '../_utils/wp.paginator.js';
import { podcastImage } from '../_utils/podcast-image.js';
import getSermonSeries from './sermonseries.js';
import getPeople from './people.js';
import { filters } from '../_utils/11ty.filters.js';

const WP_CACHE_LENGTH = process.env.WP_CACHE_LENGTH || "1d";

const assetUrl = (url) => url?.replace('globe-assets.ams3.digitaloceanspaces.com', 'assets.globe.church');

export default async () => {

  if (!process.env.API_BASE) {
    console.error("🚨 Oh no! No API base url in the env…");
    return [];
  }

  const [series, people] = await Promise.all([getSermonSeries(), getPeople()]);

  let asset = new AssetCache("preaching");

  if (asset.isCacheValid(WP_CACHE_LENGTH)) {
    console.log("[ 🎤 ] Serving sermons from the cache…");
    return withDerivedFields(await asset.getCachedValue(), series, people);
  }

  console.log("[ 🎤 ] Fetching fresh sermons…");

  // _embed brings in the featured image, which the REST response otherwise only has as an ID
  const allSermons = await wpPaginator(`${process.env.API_BASE}sermons?per_page=50&_embed=wp:featuredmedia`);

  allSermons.forEach((sermon) => {
    sermon.title = ent.decode(sermon.title.rendered);
    sermon.content = ent.decode(sermon.content.rendered);

    if (sermon.sermon_data.url) {
      sermon.sermon_data.url = assetUrl(sermon.sermon_data.url);
    }

    // The sermon's own graphic, if it has one (otherwise its series artwork is used)
    sermon.featured_img_url = assetUrl(sermon._embedded?.['wp:featuredmedia']?.[0]?.source_url) || null;

    // Keep the cache small
    delete sermon._embedded;
    delete sermon._links;
  });

  await asset.save(allSermons, "json");

  console.log(`[ 🎤 ] Imported ${allSermons.length} sermon recordings`);

  return withDerivedFields(allSermons, series, people);
}

// Worked out on every load (not stored in the cache), so cached sermons get
// them too and changes to series artwork come through straight away:
// - sermonDate: the date it was preached (usually a Sunday), falling back to
//   the publish date only if WordPress has no sermon date
// - sermonImage: the sermon's own graphic, otherwise its series artwork
// - podcastImage: a square crop of sermonImage for the podcast feed
// - summary: the sermon's text as plain text, or a generated sentence (see sermonSummary)
// - description: summary shortened to about 250 characters, for meta tags and the feed
// Sorted newest first by sermonDate.
async function withDerivedFields(sermons, allSeries, allPeople) {
  const sermonsWithFields = await Promise.all(sermons.map(async (sermon) => {
    const series = allSeries.find((s) => s.id === sermon.sermon_series?.[0]);
    const sermonImage = sermon.featured_img_url || series?.artwork_url || null;
    const sermonDate = sermon.meta?.glb_sermon_date || sermon.date;
    const speaker = allPeople.find((person) => parseInt(person.id) === parseInt(sermon.author));
    const summary = sermonSummary(sermon, sermonDate, speaker);

    return {
      ...sermon,
      sermonDate,
      sermonImage,
      podcastImage: await podcastImage(sermonImage),
      summary,
      description: shorten(summary),
    };
  }));

  return sermonsWithFields.sort((a, b) => b.sermonDate.localeCompare(a.sermonDate));
}

const DESCRIPTION_LENGTH = 250;

// The sermon's text from WordPress as plain text. Many sermons have no text,
// so fall back to what we know, e.g.
// "A sermon on Micah 5:1-6 by Jonny Miller, preached at The Globe Church on Sunday 20 December 2026."
function sermonSummary(sermon, sermonDate, speaker) {
  const text = striptags(sermon.content || "").replace(/\s+/g, " ").trim();

  if (text) return text;

  const passage = sermon.meta?.glb_sermon_passage;

  return [
    "A sermon",
    passage && `on ${passage}`,
    speaker?.name && `by ${speaker.name}`,
  ].filter(Boolean).join(" ") + `, preached at The Globe Church on ${filters.globeDate(sermonDate)}.`;
}

// Cut at a word boundary, marking the cut with an ellipsis
function shorten(text) {
  if (text.length <= DESCRIPTION_LENGTH) return text;
  return text.slice(0, DESCRIPTION_LENGTH).replace(/\s+\S*$/, "") + "…";
}
