import config from "eslint-config-plus-prettier";

export default [...config, { ignores: ["dist/", "playwright-report/", "test-results/"] }];
