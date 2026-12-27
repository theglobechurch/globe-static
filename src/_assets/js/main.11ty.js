import { bundle } from "../../_utils/11ty.esbuild.js";

export default class {
  data() {
    return {
      permalink: "/_assets/js/main.js",
      eleventyExcludeFromCollections: true,
    };
  }

  async render() {
    return bundle("./src/_assets/js/main.js");
  }
}
