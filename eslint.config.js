import compat from "eslint-plugin-compat";

// Checks the built bundle, including library code, for browser features that
// Chromium 68 (the TV's app engine) does not have. The target browser is set
// by "browserslist" in package.json.
export default [
  {
    files: ["dist/app.js"],
    ...compat.configs["flat/recommended"],
  },
];
