import Fetch from "@11ty/eleventy-fetch";

const WP_CACHE_LENGTH = process.env.WP_CACHE_LENGTH || "1d";

// Fetches every page of a WordPress REST collection. Page state is kept per
// call, so several collections can be fetched at the same time.
export const wpPaginator = async (url, cacheLength = WP_CACHE_LENGTH) => {
  let page = 1;
  let { body: items, totalPages } = await getPage(url, page, cacheLength);

  while (++page <= totalPages) {
    const { body } = await getPage(url, page, cacheLength);
    items = items.concat(body);
  }

  return items;
};

const getPage = async (url, page, cacheLength = "1d") => {
  const response = await Fetch(`${url}&page=${page}`, {
    duration: cacheLength,
    type: "json",
    directory: ".cache/.wpCache",
    returnType: "response",
  });

  const totalPages = Number(response.headers["x-wp-totalpages"]) || 1;

  console.log(`[....] Got page ${page} of ${totalPages}`);

  return { body: response.body, totalPages };
};
