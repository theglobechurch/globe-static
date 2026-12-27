import { bundle } from "../../_utils/11ty.esbuild.js";

export default class {
  data() {
    return {
      permalink: "/_assets/css/styles.css",
      eleventyExcludeFromCollections: true,
    };
  }

  async render() {
    return bundle("./src/_assets/css/styles.css", {
      // Browsers older than native CSS nesting get it flattened
      target: ["chrome109", "safari15.4", "firefox115", "edge109"],
    });
  }
}
