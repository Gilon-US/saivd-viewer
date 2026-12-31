/* eslint-disable @typescript-eslint/no-require-imports */
const JSDOMEnvironment = require("jest-environment-jsdom").default;

class JSDOMWithFetchEnvironment extends JSDOMEnvironment {
  constructor(config, context) {
    super(config, context);
    this.global.Request = globalThis.Request;
    this.global.Response = globalThis.Response;
    this.global.Headers = globalThis.Headers;
    this.global.fetch = globalThis.fetch;
  }
}

module.exports = JSDOMWithFetchEnvironment;
module.exports.default = JSDOMWithFetchEnvironment;
module.exports.TestEnvironment = JSDOMWithFetchEnvironment;
