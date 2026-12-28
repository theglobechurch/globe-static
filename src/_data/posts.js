import { AssetCache } from "@11ty/eleventy-fetch";
import ent from 'ent';
import striptags from 'striptags';
import { wpPaginator } from '../_utils/wp.paginator.js';

const WP_CACHE_LENGTH = process.env.WP_CACHE_LENGTH || "1d";
const SUMMARY_WORDS = 55;

// Line breaks and block ends become spaces, or "learnt<br>That" strips to "learntThat"
const toText = (html) => ent.decode(
  striptags(html.replace(/<br\s*\/?>|<\/(p|li|h[1-6]|blockquote|figcaption|div)>/gi, ' '))
).replace(/\s+/g, ' ').trim();

// WordPress gives no flag for a hand-written excerpt; its own ends in "[…]" or is the whole post
const isAutoExcerpt = (post) =>
  /\[&hellip;\]\s*(<\/p>)?\s*$/.test(post.excerpt.rendered) ||
  toText(post.excerpt.rendered).replace(/\s/g, '') === toText(post.content.rendered).replace(/\s/g, '');

const summarise = (post) => {
  if (!isAutoExcerpt(post)) return toText(post.excerpt.rendered);

  const words = toText(post.content.rendered).split(' ');
  if (words.length <= SUMMARY_WORDS) return words.join(' ');

  return words.slice(0, SUMMARY_WORDS).join(' ').replace(/[\s,;:.–—-]+$/, '') + '…';
};

const fetchPosts = async () => {
  // Raw API data is cached, so changes to the transform below apply without clearing the cache
  const asset = new AssetCache("posts-raw");

  if (asset.isCacheValid(WP_CACHE_LENGTH)) {
    console.log("[ 📝 ] Serving posts from the cache…");
    return asset.getCachedValue();
  }

  console.log("[ 📝 ] Fetching fresh posts…");
  const allPosts = await wpPaginator(`${process.env.API_BASE}posts?per_page=50`);
  await asset.save(allPosts, "json");
  return allPosts;
};

export default async () => {

  if (!process.env.API_BASE) {
    console.error("🚨 Oh no! No API base url in the env…");
    return [];
  }

  const allPosts = (await fetchPosts()).map((post) => {
    // Make sure all assets are served from assets, and any CMS URL is wiped out
    const body = post.content.rendered
      .replaceAll('globe-assets.ams3.digitaloceanspaces.com', 'assets.globe.church')
      .replaceAll('https://tgc-cms.globe.church/', '/');

    return {
      ...post,
      title: ent.decode(post.title.rendered),
      description: summarise(post),
      body,
      // WordPress sends false when a post has no featured image
      featured_img_url: post.featured_img_url && post.featured_img_url.replace('globe-assets.ams3.digitaloceanspaces.com', 'assets.globe.church'),
    };
  });

  console.log(`[ 📻 ] Imported ${allPosts.length} blog posts`);

  return allPosts;
};
