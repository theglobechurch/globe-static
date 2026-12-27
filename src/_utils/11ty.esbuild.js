import esbuild from "esbuild";

// Bundles an entry file (JS or CSS) with esbuild and returns the output as
// text, for an 11ty.js template to write to its permalink. Production builds
// are minified; dev builds stay readable and carry an inline sourcemap, so
// devtools point at the original source file. Errors are left to throw: a
// production build fails, and `dev` reports it without exiting.
export async function bundle(entryPoint, options = {}) {
  const isProduction = process.env.ELEVENTY_ENV === "production";

  const result = await esbuild.build({
    entryPoints: [entryPoint],
    bundle: true,
    minify: isProduction,
    sourcemap: isProduction ? false : "inline",
    write: false,
    ...options,
  });

  return result.outputFiles[0].text;
}
