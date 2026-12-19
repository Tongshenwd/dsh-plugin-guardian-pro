var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/semver/internal/constants.js
var require_constants = __commonJS({
  "node_modules/semver/internal/constants.js"(exports, module) {
    "use strict";
    var SEMVER_SPEC_VERSION = "2.0.0";
    var MAX_LENGTH = 256;
    var MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER || /* istanbul ignore next */
    9007199254740991;
    var MAX_SAFE_COMPONENT_LENGTH = 16;
    var MAX_SAFE_BUILD_LENGTH = MAX_LENGTH - 6;
    var WHITESPACE_CHARACTERS = [
      "	",
      "\n",
      "\v",
      "\f",
      "\r",
      " ",
      "\xA0",
      "\u1680",
      "\u2000",
      "\u2001",
      "\u2002",
      "\u2003",
      "\u2004",
      "\u2005",
      "\u2006",
      "\u2007",
      "\u2008",
      "\u2009",
      "\u200A",
      "\u2028",
      "\u2029",
      "\u202F",
      "\u205F",
      "\u3000",
      "\uFEFF"
    ];
    var RELEASE_TYPES = [
      "major",
      "premajor",
      "minor",
      "preminor",
      "patch",
      "prepatch",
      "prerelease"
    ];
    module.exports = {
      MAX_LENGTH,
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_SAFE_INTEGER,
      WHITESPACE_CHARACTERS,
      RELEASE_TYPES,
      SEMVER_SPEC_VERSION,
      FLAG_INCLUDE_PRERELEASE: 1,
      FLAG_LOOSE: 2
    };
  }
});

// node_modules/semver/internal/debug.js
var require_debug = __commonJS({
  "node_modules/semver/internal/debug.js"(exports, module) {
    "use strict";
    var debug = typeof process === "object" && process.env && process.env.NODE_DEBUG && /\bsemver\b/i.test(process.env.NODE_DEBUG) ? (...args) => console.error("SEMVER", ...args) : () => {
    };
    module.exports = debug;
  }
});

// node_modules/semver/internal/re.js
var require_re = __commonJS({
  "node_modules/semver/internal/re.js"(exports, module) {
    "use strict";
    var {
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_LENGTH
    } = require_constants();
    var debug = require_debug();
    exports = module.exports = {};
    var re = exports.re = [];
    var safeRe = exports.safeRe = [];
    var src = exports.src = [];
    var safeSrc = exports.safeSrc = [];
    var t = exports.t = {};
    var R = 0;
    var LETTERDASHNUMBER = "[a-zA-Z0-9-]";
    var safeRegexReplacements = [
      ["\\s", 1],
      ["\\d", MAX_LENGTH],
      [LETTERDASHNUMBER, MAX_SAFE_BUILD_LENGTH]
    ];
    var makeSafeRegex = (value) => {
      for (const [token, max] of safeRegexReplacements) {
        value = value.split(`${token}*`).join(`${token}{0,${max}}`).split(`${token}+`).join(`${token}{1,${max}}`);
      }
      return value;
    };
    var createToken = (name2, value, isGlobal) => {
      const safe = makeSafeRegex(value);
      const index = R++;
      debug(name2, index, value);
      t[name2] = index;
      src[index] = value;
      safeSrc[index] = safe;
      re[index] = new RegExp(value, isGlobal ? "g" : void 0);
      safeRe[index] = new RegExp(safe, isGlobal ? "g" : void 0);
    };
    createToken("NUMERICIDENTIFIER", "0|[1-9]\\d*");
    createToken("NUMERICIDENTIFIERLOOSE", "\\d+");
    createToken("NONNUMERICIDENTIFIER", `\\d*[a-zA-Z-]${LETTERDASHNUMBER}*`);
    createToken("MAINVERSION", `(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})`);
    createToken("MAINVERSIONLOOSE", `(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASEIDENTIFIER", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIER]})`);
    createToken("PRERELEASEIDENTIFIERLOOSE", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASE", `(?:-(${src[t.PRERELEASEIDENTIFIER]}(?:\\.${src[t.PRERELEASEIDENTIFIER]})*))`);
    createToken("PRERELEASELOOSE", `(?:-?(${src[t.PRERELEASEIDENTIFIERLOOSE]}(?:\\.${src[t.PRERELEASEIDENTIFIERLOOSE]})*))`);
    createToken("BUILDIDENTIFIER", `${LETTERDASHNUMBER}+`);
    createToken("BUILD", `(?:\\+(${src[t.BUILDIDENTIFIER]}(?:\\.${src[t.BUILDIDENTIFIER]})*))`);
    createToken("FULLPLAIN", `v?${src[t.MAINVERSION]}${src[t.PRERELEASE]}?${src[t.BUILD]}?`);
    createToken("FULL", `^${src[t.FULLPLAIN]}$`);
    createToken("LOOSEPLAIN", `[v=\\s]*${src[t.MAINVERSIONLOOSE]}${src[t.PRERELEASELOOSE]}?${src[t.BUILD]}?`);
    createToken("LOOSE", `^${src[t.LOOSEPLAIN]}$`);
    createToken("GTLT", "((?:<|>)?=?)");
    createToken("XRANGEIDENTIFIERLOOSE", `${src[t.NUMERICIDENTIFIERLOOSE]}|x|X|\\*`);
    createToken("XRANGEIDENTIFIER", `${src[t.NUMERICIDENTIFIER]}|x|X|\\*`);
    createToken("XRANGEPLAIN", `[v=\\s]*(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:${src[t.PRERELEASE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGEPLAINLOOSE", `[v=\\s]*(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:${src[t.PRERELEASELOOSE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAIN]}$`);
    createToken("XRANGELOOSE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COERCEPLAIN", `${"(^|[^\\d])(\\d{1,"}${MAX_SAFE_COMPONENT_LENGTH}})(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?`);
    createToken("COERCE", `${src[t.COERCEPLAIN]}(?:$|[^\\d])`);
    createToken("COERCEFULL", src[t.COERCEPLAIN] + `(?:${src[t.PRERELEASE]})?(?:${src[t.BUILD]})?(?:$|[^\\d])`);
    createToken("COERCERTL", src[t.COERCE], true);
    createToken("COERCERTLFULL", src[t.COERCEFULL], true);
    createToken("LONETILDE", "(?:~>?)");
    createToken("TILDETRIM", `(\\s*)${src[t.LONETILDE]}\\s+`, true);
    exports.tildeTrimReplace = "$1~";
    createToken("TILDE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAIN]}$`);
    createToken("TILDELOOSE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("LONECARET", "(?:\\^)");
    createToken("CARETTRIM", `(\\s*)${src[t.LONECARET]}\\s+`, true);
    exports.caretTrimReplace = "$1^";
    createToken("CARET", `^${src[t.LONECARET]}${src[t.XRANGEPLAIN]}$`);
    createToken("CARETLOOSE", `^${src[t.LONECARET]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COMPARATORLOOSE", `^${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]})$|^$`);
    createToken("COMPARATOR", `^${src[t.GTLT]}\\s*(${src[t.FULLPLAIN]})$|^$`);
    createToken("COMPARATORTRIM", `(\\s*)${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]}|${src[t.XRANGEPLAIN]})`, true);
    exports.comparatorTrimReplace = "$1$2$3";
    createToken("HYPHENRANGE", `^\\s*(${src[t.XRANGEPLAIN]})\\s+-\\s+(${src[t.XRANGEPLAIN]})\\s*$`);
    createToken("HYPHENRANGELOOSE", `^\\s*(${src[t.XRANGEPLAINLOOSE]})\\s+-\\s+(${src[t.XRANGEPLAINLOOSE]})\\s*$`);
    createToken("STAR", "(<|>)?=?\\s*\\*");
    createToken("GTE0", "^\\s*>=\\s*0\\.0\\.0\\s*$");
    createToken("GTE0PRE", "^\\s*>=\\s*0\\.0\\.0-0\\s*$");
  }
});

// node_modules/semver/internal/parse-options.js
var require_parse_options = __commonJS({
  "node_modules/semver/internal/parse-options.js"(exports, module) {
    "use strict";
    var looseOption = Object.freeze({ loose: true });
    var emptyOpts = Object.freeze({});
    var parseOptions = (options) => {
      if (!options) {
        return emptyOpts;
      }
      if (typeof options !== "object") {
        return looseOption;
      }
      return options;
    };
    module.exports = parseOptions;
  }
});

// node_modules/semver/internal/identifiers.js
var require_identifiers = __commonJS({
  "node_modules/semver/internal/identifiers.js"(exports, module) {
    "use strict";
    var numeric = /^[0-9]+$/;
    var compareIdentifiers = (a, b) => {
      if (typeof a === "number" && typeof b === "number") {
        return a === b ? 0 : a < b ? -1 : 1;
      }
      const anum = numeric.test(a);
      const bnum = numeric.test(b);
      if (anum && bnum) {
        a = +a;
        b = +b;
      }
      return a === b ? 0 : anum && !bnum ? -1 : bnum && !anum ? 1 : a < b ? -1 : 1;
    };
    var rcompareIdentifiers = (a, b) => compareIdentifiers(b, a);
    module.exports = {
      compareIdentifiers,
      rcompareIdentifiers
    };
  }
});

// node_modules/semver/classes/semver.js
var require_semver = __commonJS({
  "node_modules/semver/classes/semver.js"(exports, module) {
    "use strict";
    var debug = require_debug();
    var { MAX_LENGTH, MAX_SAFE_INTEGER } = require_constants();
    var { safeRe: re, t } = require_re();
    var parseOptions = require_parse_options();
    var { compareIdentifiers } = require_identifiers();
    var isPrereleaseIdentifier = (prerelease, identifier) => {
      const identifiers = identifier.split(".");
      if (identifiers.length > prerelease.length) {
        return false;
      }
      for (let i = 0; i < identifiers.length; i++) {
        if (compareIdentifiers(prerelease[i], identifiers[i]) !== 0) {
          return false;
        }
      }
      return true;
    };
    var SemVer = class _SemVer {
      constructor(version, options) {
        options = parseOptions(options);
        if (version instanceof _SemVer) {
          if (version.loose === !!options.loose && version.includePrerelease === !!options.includePrerelease) {
            return version;
          } else {
            version = version.version;
          }
        } else if (typeof version !== "string") {
          throw new TypeError(`Invalid version. Must be a string. Got type "${typeof version}".`);
        }
        if (version.length > MAX_LENGTH) {
          throw new TypeError(
            `version is longer than ${MAX_LENGTH} characters`
          );
        }
        debug("SemVer", version, options);
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        const m = version.trim().match(options.loose ? re[t.LOOSE] : re[t.FULL]);
        if (!m) {
          throw new TypeError(`Invalid Version: ${version}`);
        }
        this.raw = version;
        this.major = +m[1];
        this.minor = +m[2];
        this.patch = +m[3];
        if (this.major > MAX_SAFE_INTEGER || this.major < 0) {
          throw new TypeError("Invalid major version");
        }
        if (this.minor > MAX_SAFE_INTEGER || this.minor < 0) {
          throw new TypeError("Invalid minor version");
        }
        if (this.patch > MAX_SAFE_INTEGER || this.patch < 0) {
          throw new TypeError("Invalid patch version");
        }
        if (!m[4]) {
          this.prerelease = [];
        } else {
          this.prerelease = m[4].split(".").map((id) => {
            if (/^[0-9]+$/.test(id)) {
              const num = +id;
              if (num >= 0 && num < MAX_SAFE_INTEGER) {
                return num;
              }
            }
            return id;
          });
        }
        this.build = m[5] ? m[5].split(".") : [];
        this.format();
      }
      format() {
        this.version = `${this.major}.${this.minor}.${this.patch}`;
        if (this.prerelease.length) {
          this.version += `-${this.prerelease.join(".")}`;
        }
        return this.version;
      }
      toString() {
        return this.version;
      }
      compare(other) {
        debug("SemVer.compare", this.version, this.options, other);
        if (!(other instanceof _SemVer)) {
          if (typeof other === "string" && other === this.version) {
            return 0;
          }
          other = new _SemVer(other, this.options);
        }
        if (other.version === this.version) {
          return 0;
        }
        return this.compareMain(other) || this.comparePre(other);
      }
      compareMain(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.major < other.major) {
          return -1;
        }
        if (this.major > other.major) {
          return 1;
        }
        if (this.minor < other.minor) {
          return -1;
        }
        if (this.minor > other.minor) {
          return 1;
        }
        if (this.patch < other.patch) {
          return -1;
        }
        if (this.patch > other.patch) {
          return 1;
        }
        return 0;
      }
      comparePre(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.prerelease.length && !other.prerelease.length) {
          return -1;
        } else if (!this.prerelease.length && other.prerelease.length) {
          return 1;
        } else if (!this.prerelease.length && !other.prerelease.length) {
          return 0;
        }
        let i = 0;
        do {
          const a = this.prerelease[i];
          const b = other.prerelease[i];
          debug("prerelease compare", i, a, b);
          if (a === void 0 && b === void 0) {
            return 0;
          } else if (b === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b) {
            continue;
          } else {
            return compareIdentifiers(a, b);
          }
        } while (++i);
      }
      compareBuild(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        let i = 0;
        do {
          const a = this.build[i];
          const b = other.build[i];
          debug("build compare", i, a, b);
          if (a === void 0 && b === void 0) {
            return 0;
          } else if (b === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b) {
            continue;
          } else {
            return compareIdentifiers(a, b);
          }
        } while (++i);
      }
      // preminor will bump the version up to the next minor release, and immediately
      // down to pre-release. premajor and prepatch work the same way.
      inc(release, identifier, identifierBase) {
        if (release.startsWith("pre")) {
          if (!identifier && identifierBase === false) {
            throw new Error("invalid increment argument: identifier is empty");
          }
          if (identifier) {
            const match = `-${identifier}`.match(this.options.loose ? re[t.PRERELEASELOOSE] : re[t.PRERELEASE]);
            if (!match || match[1] !== identifier) {
              throw new Error(`invalid identifier: ${identifier}`);
            }
          }
        }
        switch (release) {
          case "premajor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor = 0;
            this.major++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "preminor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "prepatch":
            this.prerelease.length = 0;
            this.inc("patch", identifier, identifierBase);
            this.inc("pre", identifier, identifierBase);
            break;
          // If the input is a non-prerelease version, this acts the same as
          // prepatch.
          case "prerelease":
            if (this.prerelease.length === 0) {
              this.inc("patch", identifier, identifierBase);
            }
            this.inc("pre", identifier, identifierBase);
            break;
          case "release":
            if (this.prerelease.length === 0) {
              throw new Error(`version ${this.raw} is not a prerelease`);
            }
            this.prerelease.length = 0;
            break;
          case "major":
            if (this.minor !== 0 || this.patch !== 0 || this.prerelease.length === 0) {
              this.major++;
            }
            this.minor = 0;
            this.patch = 0;
            this.prerelease = [];
            break;
          case "minor":
            if (this.patch !== 0 || this.prerelease.length === 0) {
              this.minor++;
            }
            this.patch = 0;
            this.prerelease = [];
            break;
          case "patch":
            if (this.prerelease.length === 0) {
              this.patch++;
            }
            this.prerelease = [];
            break;
          // This probably shouldn't be used publicly.
          // 1.0.0 'pre' would become 1.0.0-0 which is the wrong direction.
          case "pre": {
            const base = Number(identifierBase) ? 1 : 0;
            if (this.prerelease.length === 0) {
              this.prerelease = [base];
            } else {
              let i = this.prerelease.length;
              while (--i >= 0) {
                if (typeof this.prerelease[i] === "number") {
                  this.prerelease[i]++;
                  i = -2;
                }
              }
              if (i === -1) {
                if (identifier === this.prerelease.join(".") && identifierBase === false) {
                  throw new Error("invalid increment argument: identifier already exists");
                }
                this.prerelease.push(base);
              }
            }
            if (identifier) {
              let prerelease = [identifier, base];
              if (identifierBase === false) {
                prerelease = [identifier];
              }
              if (isPrereleaseIdentifier(this.prerelease, identifier)) {
                const prereleaseBase = this.prerelease[identifier.split(".").length];
                if (isNaN(prereleaseBase)) {
                  this.prerelease = prerelease;
                }
              } else {
                this.prerelease = prerelease;
              }
            }
            break;
          }
          default:
            throw new Error(`invalid increment argument: ${release}`);
        }
        this.raw = this.format();
        if (this.build.length) {
          this.raw += `+${this.build.join(".")}`;
        }
        return this;
      }
    };
    module.exports = SemVer;
  }
});

// node_modules/semver/functions/parse.js
var require_parse = __commonJS({
  "node_modules/semver/functions/parse.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var parse = (version, options, throwErrors = false) => {
      if (version instanceof SemVer) {
        return version;
      }
      try {
        return new SemVer(version, options);
      } catch (er) {
        if (!throwErrors) {
          return null;
        }
        throw er;
      }
    };
    module.exports = parse;
  }
});

// node_modules/semver/functions/valid.js
var require_valid = __commonJS({
  "node_modules/semver/functions/valid.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var valid = (version, options) => {
      const v = parse(version, options);
      return v ? v.version : null;
    };
    module.exports = valid;
  }
});

// node_modules/semver/functions/clean.js
var require_clean = __commonJS({
  "node_modules/semver/functions/clean.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var clean = (version, options) => {
      const s = parse(version.trim().replace(/^[=v]+/, ""), options);
      return s ? s.version : null;
    };
    module.exports = clean;
  }
});

// node_modules/semver/functions/inc.js
var require_inc = __commonJS({
  "node_modules/semver/functions/inc.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var inc = (version, release, options, identifier, identifierBase) => {
      if (typeof options === "string") {
        identifierBase = identifier;
        identifier = options;
        options = void 0;
      }
      try {
        return new SemVer(
          version instanceof SemVer ? version.version : version,
          options
        ).inc(release, identifier, identifierBase).version;
      } catch (er) {
        return null;
      }
    };
    module.exports = inc;
  }
});

// node_modules/semver/functions/diff.js
var require_diff = __commonJS({
  "node_modules/semver/functions/diff.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var diff = (version1, version2) => {
      const v1 = parse(version1, null, true);
      const v2 = parse(version2, null, true);
      const comparison = v1.compare(v2);
      if (comparison === 0) {
        return null;
      }
      const v1Higher = comparison > 0;
      const highVersion = v1Higher ? v1 : v2;
      const lowVersion = v1Higher ? v2 : v1;
      const highHasPre = !!highVersion.prerelease.length;
      const lowHasPre = !!lowVersion.prerelease.length;
      if (lowHasPre && !highHasPre) {
        if (!lowVersion.patch && !lowVersion.minor) {
          return "major";
        }
        if (lowVersion.compareMain(highVersion) === 0) {
          if (lowVersion.minor && !lowVersion.patch) {
            return "minor";
          }
          return "patch";
        }
      }
      const prefix = highHasPre ? "pre" : "";
      if (v1.major !== v2.major) {
        return prefix + "major";
      }
      if (v1.minor !== v2.minor) {
        return prefix + "minor";
      }
      if (v1.patch !== v2.patch) {
        return prefix + "patch";
      }
      return "prerelease";
    };
    module.exports = diff;
  }
});

// node_modules/semver/functions/major.js
var require_major = __commonJS({
  "node_modules/semver/functions/major.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var major = (a, loose) => new SemVer(a, loose).major;
    module.exports = major;
  }
});

// node_modules/semver/functions/minor.js
var require_minor = __commonJS({
  "node_modules/semver/functions/minor.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var minor = (a, loose) => new SemVer(a, loose).minor;
    module.exports = minor;
  }
});

// node_modules/semver/functions/patch.js
var require_patch = __commonJS({
  "node_modules/semver/functions/patch.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var patch = (a, loose) => new SemVer(a, loose).patch;
    module.exports = patch;
  }
});

// node_modules/semver/functions/prerelease.js
var require_prerelease = __commonJS({
  "node_modules/semver/functions/prerelease.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var prerelease = (version, options) => {
      const parsed = parse(version, options);
      return parsed && parsed.prerelease.length ? parsed.prerelease : null;
    };
    module.exports = prerelease;
  }
});

// node_modules/semver/functions/compare.js
var require_compare = __commonJS({
  "node_modules/semver/functions/compare.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var compare = (a, b, loose) => new SemVer(a, loose).compare(new SemVer(b, loose));
    module.exports = compare;
  }
});

// node_modules/semver/functions/rcompare.js
var require_rcompare = __commonJS({
  "node_modules/semver/functions/rcompare.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var rcompare = (a, b, loose) => compare(b, a, loose);
    module.exports = rcompare;
  }
});

// node_modules/semver/functions/compare-loose.js
var require_compare_loose = __commonJS({
  "node_modules/semver/functions/compare-loose.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var compareLoose = (a, b) => compare(a, b, true);
    module.exports = compareLoose;
  }
});

// node_modules/semver/functions/compare-build.js
var require_compare_build = __commonJS({
  "node_modules/semver/functions/compare-build.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var compareBuild = (a, b, loose) => {
      const versionA = new SemVer(a, loose);
      const versionB = new SemVer(b, loose);
      return versionA.compare(versionB) || versionA.compareBuild(versionB);
    };
    module.exports = compareBuild;
  }
});

// node_modules/semver/functions/sort.js
var require_sort = __commonJS({
  "node_modules/semver/functions/sort.js"(exports, module) {
    "use strict";
    var compareBuild = require_compare_build();
    var sort = (list, loose) => list.sort((a, b) => compareBuild(a, b, loose));
    module.exports = sort;
  }
});

// node_modules/semver/functions/rsort.js
var require_rsort = __commonJS({
  "node_modules/semver/functions/rsort.js"(exports, module) {
    "use strict";
    var compareBuild = require_compare_build();
    var rsort = (list, loose) => list.sort((a, b) => compareBuild(b, a, loose));
    module.exports = rsort;
  }
});

// node_modules/semver/functions/gt.js
var require_gt = __commonJS({
  "node_modules/semver/functions/gt.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var gt = (a, b, loose) => compare(a, b, loose) > 0;
    module.exports = gt;
  }
});

// node_modules/semver/functions/lt.js
var require_lt = __commonJS({
  "node_modules/semver/functions/lt.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var lt = (a, b, loose) => compare(a, b, loose) < 0;
    module.exports = lt;
  }
});

// node_modules/semver/functions/eq.js
var require_eq = __commonJS({
  "node_modules/semver/functions/eq.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var eq = (a, b, loose) => compare(a, b, loose) === 0;
    module.exports = eq;
  }
});

// node_modules/semver/functions/neq.js
var require_neq = __commonJS({
  "node_modules/semver/functions/neq.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var neq = (a, b, loose) => compare(a, b, loose) !== 0;
    module.exports = neq;
  }
});

// node_modules/semver/functions/gte.js
var require_gte = __commonJS({
  "node_modules/semver/functions/gte.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var gte = (a, b, loose) => compare(a, b, loose) >= 0;
    module.exports = gte;
  }
});

// node_modules/semver/functions/lte.js
var require_lte = __commonJS({
  "node_modules/semver/functions/lte.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var lte = (a, b, loose) => compare(a, b, loose) <= 0;
    module.exports = lte;
  }
});

// node_modules/semver/functions/cmp.js
var require_cmp = __commonJS({
  "node_modules/semver/functions/cmp.js"(exports, module) {
    "use strict";
    var eq = require_eq();
    var neq = require_neq();
    var gt = require_gt();
    var gte = require_gte();
    var lt = require_lt();
    var lte = require_lte();
    var cmp = (a, op, b, loose) => {
      switch (op) {
        case "===":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b === "object") {
            b = b.version;
          }
          return a === b;
        case "!==":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b === "object") {
            b = b.version;
          }
          return a !== b;
        case "":
        case "=":
        case "==":
          return eq(a, b, loose);
        case "!=":
          return neq(a, b, loose);
        case ">":
          return gt(a, b, loose);
        case ">=":
          return gte(a, b, loose);
        case "<":
          return lt(a, b, loose);
        case "<=":
          return lte(a, b, loose);
        default:
          throw new TypeError(`Invalid operator: ${op}`);
      }
    };
    module.exports = cmp;
  }
});

// node_modules/semver/functions/coerce.js
var require_coerce = __commonJS({
  "node_modules/semver/functions/coerce.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var parse = require_parse();
    var { safeRe: re, t } = require_re();
    var coerce = (version, options) => {
      if (version instanceof SemVer) {
        return version;
      }
      if (typeof version === "number") {
        version = String(version);
      }
      if (typeof version !== "string") {
        return null;
      }
      options = options || {};
      let match = null;
      if (!options.rtl) {
        match = version.match(options.includePrerelease ? re[t.COERCEFULL] : re[t.COERCE]);
      } else {
        const coerceRtlRegex = options.includePrerelease ? re[t.COERCERTLFULL] : re[t.COERCERTL];
        let next;
        while ((next = coerceRtlRegex.exec(version)) && (!match || match.index + match[0].length !== version.length)) {
          if (!match || next.index + next[0].length !== match.index + match[0].length) {
            match = next;
          }
          coerceRtlRegex.lastIndex = next.index + next[1].length + next[2].length;
        }
        coerceRtlRegex.lastIndex = -1;
      }
      if (match === null) {
        return null;
      }
      const major = match[2];
      const minor = match[3] || "0";
      const patch = match[4] || "0";
      const prerelease = options.includePrerelease && match[5] ? `-${match[5]}` : "";
      const build = options.includePrerelease && match[6] ? `+${match[6]}` : "";
      return parse(`${major}.${minor}.${patch}${prerelease}${build}`, options);
    };
    module.exports = coerce;
  }
});

// node_modules/semver/functions/truncate.js
var require_truncate = __commonJS({
  "node_modules/semver/functions/truncate.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var constants = require_constants();
    var SemVer = require_semver();
    var truncate = (version, truncation, options) => {
      if (!constants.RELEASE_TYPES.includes(truncation)) {
        return null;
      }
      const clonedVersion = cloneInputVersion(version, options);
      return clonedVersion && doTruncation(clonedVersion, truncation);
    };
    var cloneInputVersion = (version, options) => {
      const versionStringToParse = version instanceof SemVer ? version.version : version;
      return parse(versionStringToParse, options);
    };
    var doTruncation = (version, truncation) => {
      if (isPrerelease(truncation)) {
        return version.version;
      }
      version.prerelease = [];
      switch (truncation) {
        case "major":
          version.minor = 0;
          version.patch = 0;
          break;
        case "minor":
          version.patch = 0;
          break;
      }
      return version.format();
    };
    var isPrerelease = (type) => {
      return type.startsWith("pre");
    };
    module.exports = truncate;
  }
});

// node_modules/semver/internal/lrucache.js
var require_lrucache = __commonJS({
  "node_modules/semver/internal/lrucache.js"(exports, module) {
    "use strict";
    var LRUCache = class {
      constructor() {
        this.max = 1e3;
        this.map = /* @__PURE__ */ new Map();
      }
      get(key) {
        const value = this.map.get(key);
        if (value === void 0) {
          return void 0;
        } else {
          this.map.delete(key);
          this.map.set(key, value);
          return value;
        }
      }
      delete(key) {
        return this.map.delete(key);
      }
      set(key, value) {
        const deleted = this.delete(key);
        if (!deleted && value !== void 0) {
          if (this.map.size >= this.max) {
            const firstKey = this.map.keys().next().value;
            this.delete(firstKey);
          }
          this.map.set(key, value);
        }
        return this;
      }
    };
    module.exports = LRUCache;
  }
});

// node_modules/semver/internal/trim-comparator-whitespace.js
var require_trim_comparator_whitespace = __commonJS({
  "node_modules/semver/internal/trim-comparator-whitespace.js"(exports, module) {
    "use strict";
    var {
      MAX_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      WHITESPACE_CHARACTERS
    } = require_constants();
    var whitespace = new Uint8Array(65536);
    for (const char of WHITESPACE_CHARACTERS) {
      whitespace[char.charCodeAt(0)] = 1;
    }
    var isWhitespace = (char) => char !== void 0 && whitespace[char.charCodeAt(0)] === 1;
    var isVersionPrefix = (char) => char === "v" || char === "=" || isWhitespace(char);
    var isDigit = (char) => char !== void 0 && char >= "0" && char <= "9";
    var isLetter = (char) => char !== void 0 && (char >= "a" && char <= "z" || char >= "A" && char <= "Z");
    var isIdentifierCharacter = (char) => isDigit(char) || isLetter(char) || char === "-";
    var isVersionStart = (char) => isDigit(char) || char === "x" || char === "X" || char === "*";
    var findDigitsEndIndex = (range, start, limit, digitRuns) => {
      if (!isDigit(range[start])) {
        return start;
      }
      if (start >= digitRuns.start && start < digitRuns.end) {
        return Math.min(start + limit, digitRuns.end);
      }
      if (start >= digitRuns.previousStart && start < digitRuns.previousEnd) {
        return Math.min(start + limit, digitRuns.previousEnd);
      }
      let end = start + 1;
      while (isDigit(range[end])) {
        end++;
      }
      digitRuns.previousStart = digitRuns.start;
      digitRuns.previousEnd = digitRuns.end;
      digitRuns.start = start;
      digitRuns.end = end;
      return Math.min(start + limit, end);
    };
    var findVersionNumberEndIndex = (range, start, loose, digitRuns) => {
      if (!loose && range[start] === "0") {
        return start + 1;
      }
      return findDigitsEndIndex(range, start, loose ? MAX_LENGTH : MAX_LENGTH + 1, digitRuns);
    };
    var findPrereleaseIdentifierEndIndex = (range, start, loose, digitRuns) => {
      const digitsEnd = findDigitsEndIndex(range, start, MAX_LENGTH, digitRuns);
      if (isLetter(range[digitsEnd]) || range[digitsEnd] === "-") {
        let end = digitsEnd + 1;
        const limit = end + MAX_SAFE_BUILD_LENGTH;
        while (end < limit && isIdentifierCharacter(range[end])) {
          end++;
        }
        return end;
      }
      return findVersionNumberEndIndex(range, start, loose, digitRuns);
    };
    var findPrereleaseEndIndex = (range, start, loose, digitRuns) => {
      const hyphen = range[start] === "-";
      if (!loose && !hyphen) {
        return start;
      }
      const identifierStart = start + (hyphen ? 1 : 0);
      let end = findPrereleaseIdentifierEndIndex(range, identifierStart, loose, digitRuns);
      if (end === identifierStart) {
        if (!loose || !hyphen) {
          return start;
        }
        end = findPrereleaseIdentifierEndIndex(range, start, loose, digitRuns);
      }
      while (range[end] === ".") {
        const next = findPrereleaseIdentifierEndIndex(range, end + 1, loose, digitRuns);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findBuildIdentifierEndIndex = (range, start) => {
      let end = start;
      while (end - start < MAX_SAFE_BUILD_LENGTH && isIdentifierCharacter(range[end])) {
        end++;
      }
      return end;
    };
    var findBuildEndIndex = (range, start) => {
      if (range[start] !== "+") {
        return start;
      }
      let end = findBuildIdentifierEndIndex(range, start + 1);
      if (end === start + 1) {
        return start;
      }
      while (range[end] === ".") {
        const next = findBuildIdentifierEndIndex(range, end + 1);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findLooseFullVersionEndIndex = (range, start, digitRuns) => {
      let end = start;
      for (let component = 0; component < 3; component++) {
        const next = findVersionNumberEndIndex(range, end, true, digitRuns);
        if (next === end) {
          return start;
        }
        end = next;
        if (component < 2) {
          if (range[end] !== ".") {
            return start;
          }
          end++;
        }
      }
      const prereleaseEnd = findPrereleaseEndIndex(range, end, true, digitRuns);
      return findBuildEndIndex(range, prereleaseEnd);
    };
    var findPartialVersionComponentEndIndex = (range, start, digitRuns) => {
      if (isDigit(range[start])) {
        return findVersionNumberEndIndex(range, start, false, digitRuns);
      }
      return isVersionStart(range[start]) ? start + 1 : start;
    };
    var findPartialVersionEndIndex = (range, start, digitRuns) => {
      let end = findPartialVersionComponentEndIndex(range, start, digitRuns);
      for (let component = 0; component < 2; component++) {
        if (range[end] !== ".") {
          return end;
        }
        const next = findPartialVersionComponentEndIndex(range, end + 1, digitRuns);
        if (next === end + 1) {
          return end;
        }
        end = next;
      }
      const prereleaseEnd = findPrereleaseEndIndex(range, end, false, digitRuns);
      return findBuildEndIndex(range, prereleaseEnd);
    };
    var findVersionEndIndex = (range, start, digitRuns) => {
      const fullVersionEnd = findLooseFullVersionEndIndex(range, start, digitRuns);
      return fullVersionEnd !== start ? fullVersionEnd : findPartialVersionEndIndex(range, start, digitRuns);
    };
    var findRemovableWhitespaceIndex = (range, matchStart) => {
      let position = matchStart;
      if (isWhitespace(range[position])) {
        position++;
      }
      if (range[position] === "<" || range[position] === ">") {
        position++;
      }
      if (range[position] === "=") {
        position++;
      }
      return isWhitespace(range[position]) ? position : -1;
    };
    var trimComparatorWhitespace = (range) => {
      let result = "";
      let copyFrom = 0;
      let cursor = 0;
      const digitRuns = { start: -1, end: -1, previousStart: -1, previousEnd: -1 };
      while (cursor < range.length) {
        const matchStart = cursor;
        if (range[cursor] === "<" || range[cursor] === ">") {
          cursor++;
        } else if (!isVersionPrefix(range[cursor]) && !isVersionStart(range[cursor])) {
          cursor++;
          continue;
        }
        while (cursor < range.length && isVersionPrefix(range[cursor])) {
          cursor++;
        }
        if (!isVersionStart(range[cursor])) {
          continue;
        }
        const whitespacePosition = findRemovableWhitespaceIndex(range, matchStart);
        if (whitespacePosition !== -1) {
          result += range.slice(copyFrom, whitespacePosition);
          copyFrom = whitespacePosition + 1;
        }
        cursor = findVersionEndIndex(range, cursor, digitRuns);
      }
      return result + range.slice(copyFrom);
    };
    module.exports = trimComparatorWhitespace;
  }
});

// node_modules/semver/classes/range.js
var require_range = __commonJS({
  "node_modules/semver/classes/range.js"(exports, module) {
    "use strict";
    var SPACE_CHARACTERS = /\s+/g;
    var Range = class _Range {
      constructor(range, options) {
        options = parseOptions(options);
        if (range instanceof _Range) {
          if (range.loose === !!options.loose && range.includePrerelease === !!options.includePrerelease) {
            return range;
          } else {
            return new _Range(range.raw, options);
          }
        }
        if (range instanceof Comparator) {
          this.raw = range.value;
          this.set = [[range]];
          this.formatted = void 0;
          return this;
        }
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        this.raw = range.trim().replace(SPACE_CHARACTERS, " ");
        this.set = this.raw.split("||").map((r) => this.parseRange(r.trim())).filter((c) => c.length);
        if (!this.set.length) {
          throw new TypeError(`Invalid SemVer Range: ${this.raw}`);
        }
        if (this.set.length > 1) {
          const first = this.set[0];
          this.set = this.set.filter((c) => !isNullSet(c[0]));
          if (this.set.length === 0) {
            this.set = [first];
          } else if (this.set.length > 1) {
            for (const c of this.set) {
              if (c.length === 1 && isAny(c[0])) {
                this.set = [c];
                break;
              }
            }
          }
        }
        this.formatted = void 0;
      }
      get range() {
        if (this.formatted === void 0) {
          this.formatted = "";
          for (let i = 0; i < this.set.length; i++) {
            if (i > 0) {
              this.formatted += "||";
            }
            const comps = this.set[i];
            for (let k = 0; k < comps.length; k++) {
              if (k > 0) {
                this.formatted += " ";
              }
              this.formatted += comps[k].toString().trim();
            }
          }
        }
        return this.formatted;
      }
      format() {
        return this.range;
      }
      toString() {
        return this.range;
      }
      parseRange(range) {
        range = range.replace(BUILDSTRIPRE, "");
        const memoOpts = (this.options.includePrerelease && FLAG_INCLUDE_PRERELEASE) | (this.options.loose && FLAG_LOOSE);
        const memoKey = memoOpts + ":" + range;
        const cached = cache.get(memoKey);
        if (cached) {
          return cached;
        }
        const loose = this.options.loose;
        const hr = loose ? re[t.HYPHENRANGELOOSE] : re[t.HYPHENRANGE];
        range = range.replace(hr, hyphenReplace(this.options.includePrerelease));
        debug("hyphen replace", range);
        range = trimComparatorWhitespace(range);
        debug("comparator trim", range);
        range = range.replace(re[t.TILDETRIM], tildeTrimReplace);
        debug("tilde trim", range);
        range = range.replace(re[t.CARETTRIM], caretTrimReplace);
        debug("caret trim", range);
        let rangeList = range.split(" ").map((comp) => parseComparator(comp, this.options)).join(" ").split(/\s+/).map((comp) => replaceGTE0(comp, this.options));
        if (loose) {
          rangeList = rangeList.filter((comp) => {
            debug("loose invalid filter", comp, this.options);
            return !!comp.match(re[t.COMPARATORLOOSE]);
          });
        }
        debug("range list", rangeList);
        const rangeMap = /* @__PURE__ */ new Map();
        const comparators = rangeList.map((comp) => new Comparator(comp, this.options));
        for (const comp of comparators) {
          if (isNullSet(comp)) {
            return [comp];
          }
          rangeMap.set(comp.value, comp);
        }
        if (rangeMap.size > 1 && rangeMap.has("")) {
          rangeMap.delete("");
        }
        const result = [...rangeMap.values()];
        cache.set(memoKey, result);
        return result;
      }
      intersects(range, options) {
        if (!(range instanceof _Range)) {
          throw new TypeError("a Range is required");
        }
        return this.set.some((thisComparators) => {
          return isSatisfiable(thisComparators, options) && range.set.some((rangeComparators) => {
            return isSatisfiable(rangeComparators, options) && thisComparators.every((thisComparator) => {
              return rangeComparators.every((rangeComparator) => {
                return thisComparator.intersects(rangeComparator, options);
              });
            });
          });
        });
      }
      // if ANY of the sets match ALL of its comparators, then pass
      test(version) {
        if (!version) {
          return false;
        }
        if (typeof version === "string") {
          try {
            version = new SemVer(version, this.options);
          } catch (er) {
            return false;
          }
        }
        for (let i = 0; i < this.set.length; i++) {
          if (testSet(this.set[i], version, this.options)) {
            return true;
          }
        }
        return false;
      }
    };
    module.exports = Range;
    var LRU = require_lrucache();
    var cache = new LRU();
    var parseOptions = require_parse_options();
    var Comparator = require_comparator();
    var debug = require_debug();
    var SemVer = require_semver();
    var trimComparatorWhitespace = require_trim_comparator_whitespace();
    var {
      safeRe: re,
      src,
      t,
      tildeTrimReplace,
      caretTrimReplace
    } = require_re();
    var { FLAG_INCLUDE_PRERELEASE, FLAG_LOOSE } = require_constants();
    var BUILDSTRIPRE = new RegExp(src[t.BUILD], "g");
    var isNullSet = (c) => c.value === "<0.0.0-0";
    var isAny = (c) => c.value === "";
    var isSatisfiable = (comparators, options) => {
      let result = true;
      const remainingComparators = comparators.slice();
      let testComparator = remainingComparators.pop();
      while (result && remainingComparators.length) {
        result = remainingComparators.every((otherComparator) => {
          return testComparator.intersects(otherComparator, options);
        });
        testComparator = remainingComparators.pop();
      }
      return result;
    };
    var parseComparator = (comp, options) => {
      comp = comp.replace(re[t.BUILD], "");
      debug("comp", comp, options);
      comp = replaceCarets(comp, options);
      debug("caret", comp);
      comp = replaceTildes(comp, options);
      debug("tildes", comp);
      comp = replaceXRanges(comp, options);
      debug("xrange", comp);
      comp = replaceStars(comp, options);
      debug("stars", comp);
      return comp;
    };
    var isX = (id) => !id || id.toLowerCase() === "x" || id === "*";
    var invalidXRangeOrder = (M, m, p) => isX(M) && !isX(m) || isX(m) && p && !isX(p);
    var replaceTildes = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceTilde(c, options)).join(" ");
    };
    var replaceTilde = (comp, options) => {
      const r = options.loose ? re[t.TILDELOOSE] : re[t.TILDE];
      const z = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_, M, m, p, pr) => {
        debug("tilde", comp, _, M, m, p, pr);
        let ret;
        if (isX(M)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
        } else if (isX(p)) {
          ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
        } else if (pr) {
          debug("replaceTilde pr", pr);
          ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
        } else {
          ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
        }
        debug("tilde return", ret);
        return ret;
      });
    };
    var replaceCarets = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceCaret(c, options)).join(" ");
    };
    var replaceCaret = (comp, options) => {
      debug("caret", comp, options);
      const r = options.loose ? re[t.CARETLOOSE] : re[t.CARET];
      const z = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_, M, m, p, pr) => {
        debug("caret", comp, _, M, m, p, pr);
        let ret;
        if (isX(M)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
        } else if (isX(p)) {
          if (M === "0") {
            ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
          } else {
            ret = `>=${M}.${m}.0${z} <${+M + 1}.0.0-0`;
          }
        } else if (pr) {
          debug("replaceCaret pr", pr);
          if (M === "0") {
            if (m === "0") {
              ret = `>=${M}.${m}.${p}-${pr} <${M}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M}.${m}.${p}-${pr} <${+M + 1}.0.0-0`;
          }
        } else {
          debug("no pr");
          if (M === "0") {
            if (m === "0") {
              ret = `>=${M}.${m}.${p} <${M}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M}.${m}.${p} <${+M + 1}.0.0-0`;
          }
        }
        debug("caret return", ret);
        return ret;
      });
    };
    var replaceXRanges = (comp, options) => {
      debug("replaceXRanges", comp, options);
      return comp.split(/\s+/).map((c) => replaceXRange(c, options)).join(" ");
    };
    var replaceXRange = (comp, options) => {
      comp = comp.trim();
      const r = options.loose ? re[t.XRANGELOOSE] : re[t.XRANGE];
      return comp.replace(r, (ret, gtlt, M, m, p, pr) => {
        debug("xRange", comp, ret, gtlt, M, m, p, pr);
        if (invalidXRangeOrder(M, m, p)) {
          return comp;
        }
        const xM = isX(M);
        const xm = xM || isX(m);
        const xp = xm || isX(p);
        const anyX = xp;
        if (gtlt === "=" && anyX) {
          gtlt = "";
        }
        pr = options.includePrerelease ? "-0" : "";
        if (xM) {
          if (gtlt === ">" || gtlt === "<") {
            ret = "<0.0.0-0";
          } else {
            ret = "*";
          }
        } else if (gtlt && anyX) {
          if (xm) {
            m = 0;
          }
          p = 0;
          if (gtlt === ">") {
            gtlt = ">=";
            if (xm) {
              M = +M + 1;
              m = 0;
              p = 0;
            } else {
              m = +m + 1;
              p = 0;
            }
          } else if (gtlt === "<=") {
            gtlt = "<";
            if (xm) {
              M = +M + 1;
            } else {
              m = +m + 1;
            }
          }
          if (gtlt === "<") {
            pr = "-0";
          }
          ret = `${gtlt + M}.${m}.${p}${pr}`;
        } else if (xm) {
          ret = `>=${M}.0.0${pr} <${+M + 1}.0.0-0`;
        } else if (xp) {
          ret = `>=${M}.${m}.0${pr} <${M}.${+m + 1}.0-0`;
        }
        debug("xRange return", ret);
        return ret;
      });
    };
    var replaceStars = (comp, options) => {
      debug("replaceStars", comp, options);
      return comp.trim().replace(re[t.STAR], "");
    };
    var replaceGTE0 = (comp, options) => {
      debug("replaceGTE0", comp, options);
      return comp.trim().replace(re[options.includePrerelease ? t.GTE0PRE : t.GTE0], "");
    };
    var hyphenReplace = (incPr) => ($0, from, fM, fm, fp, fpr, fb, to, tM, tm, tp, tpr) => {
      if (isX(fM)) {
        from = "";
      } else if (isX(fm)) {
        from = `>=${fM}.0.0${incPr ? "-0" : ""}`;
      } else if (isX(fp)) {
        from = `>=${fM}.${fm}.0${incPr ? "-0" : ""}`;
      } else if (fpr) {
        from = `>=${from}`;
      } else {
        from = `>=${from}${incPr ? "-0" : ""}`;
      }
      if (isX(tM)) {
        to = "";
      } else if (isX(tm)) {
        to = `<${+tM + 1}.0.0-0`;
      } else if (isX(tp)) {
        to = `<${tM}.${+tm + 1}.0-0`;
      } else if (tpr) {
        to = `<=${tM}.${tm}.${tp}-${tpr}`;
      } else if (incPr) {
        to = `<${tM}.${tm}.${+tp + 1}-0`;
      } else {
        to = `<=${to}`;
      }
      return `${from} ${to}`.trim();
    };
    var testSet = (set, version, options) => {
      for (let i = 0; i < set.length; i++) {
        if (!set[i].test(version)) {
          return false;
        }
      }
      if (version.prerelease.length && !options.includePrerelease) {
        for (let i = 0; i < set.length; i++) {
          debug(set[i].semver);
          if (set[i].semver === Comparator.ANY) {
            continue;
          }
          if (set[i].semver.prerelease.length > 0) {
            const allowed = set[i].semver;
            if (allowed.major === version.major && allowed.minor === version.minor && allowed.patch === version.patch) {
              return true;
            }
          }
        }
        return false;
      }
      return true;
    };
  }
});

// node_modules/semver/classes/comparator.js
var require_comparator = __commonJS({
  "node_modules/semver/classes/comparator.js"(exports, module) {
    "use strict";
    var ANY = Symbol("SemVer ANY");
    var Comparator = class _Comparator {
      static get ANY() {
        return ANY;
      }
      constructor(comp, options) {
        options = parseOptions(options);
        if (comp instanceof _Comparator) {
          if (comp.loose === !!options.loose) {
            return comp;
          } else {
            comp = comp.value;
          }
        }
        comp = comp.trim().split(/\s+/).join(" ");
        debug("comparator", comp, options);
        this.options = options;
        this.loose = !!options.loose;
        this.parse(comp);
        if (this.semver === ANY) {
          this.value = "";
        } else {
          this.value = this.operator + this.semver.version;
        }
        debug("comp", this);
      }
      parse(comp) {
        const r = this.options.loose ? re[t.COMPARATORLOOSE] : re[t.COMPARATOR];
        const m = comp.match(r);
        if (!m) {
          throw new TypeError(`Invalid comparator: ${comp}`);
        }
        this.operator = m[1] !== void 0 ? m[1] : "";
        if (this.operator === "=") {
          this.operator = "";
        }
        if (!m[2]) {
          this.semver = ANY;
        } else {
          this.semver = new SemVer(m[2], this.options.loose);
        }
      }
      toString() {
        return this.value;
      }
      test(version) {
        debug("Comparator.test", version, this.options.loose);
        if (this.semver === ANY || version === ANY) {
          return true;
        }
        if (typeof version === "string") {
          try {
            version = new SemVer(version, this.options);
          } catch (er) {
            return false;
          }
        }
        return cmp(version, this.operator, this.semver, this.options);
      }
      intersects(comp, options) {
        if (!(comp instanceof _Comparator)) {
          throw new TypeError("a Comparator is required");
        }
        if (this.operator === "") {
          if (this.value === "") {
            return true;
          }
          return new Range(comp.value, options).test(this.value);
        } else if (comp.operator === "") {
          if (comp.value === "") {
            return true;
          }
          return new Range(this.value, options).test(comp.semver);
        }
        options = parseOptions(options);
        if (options.includePrerelease && (this.value === "<0.0.0-0" || comp.value === "<0.0.0-0")) {
          return false;
        }
        if (!options.includePrerelease && (this.value.startsWith("<0.0.0") || comp.value.startsWith("<0.0.0"))) {
          return false;
        }
        if (this.operator.startsWith(">") && comp.operator.startsWith(">")) {
          return true;
        }
        if (this.operator.startsWith("<") && comp.operator.startsWith("<")) {
          return true;
        }
        if (this.semver.version === comp.semver.version && this.operator.includes("=") && comp.operator.includes("=")) {
          return true;
        }
        if (cmp(this.semver, "<", comp.semver, options) && this.operator.startsWith(">") && comp.operator.startsWith("<")) {
          return true;
        }
        if (cmp(this.semver, ">", comp.semver, options) && this.operator.startsWith("<") && comp.operator.startsWith(">")) {
          return true;
        }
        return false;
      }
    };
    module.exports = Comparator;
    var parseOptions = require_parse_options();
    var { safeRe: re, t } = require_re();
    var cmp = require_cmp();
    var debug = require_debug();
    var SemVer = require_semver();
    var Range = require_range();
  }
});

// node_modules/semver/functions/satisfies.js
var require_satisfies = __commonJS({
  "node_modules/semver/functions/satisfies.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var satisfies = (version, range, options) => {
      try {
        range = new Range(range, options);
      } catch (er) {
        return false;
      }
      return range.test(version);
    };
    module.exports = satisfies;
  }
});

// node_modules/semver/ranges/to-comparators.js
var require_to_comparators = __commonJS({
  "node_modules/semver/ranges/to-comparators.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var toComparators = (range, options) => new Range(range, options).set.map((comp) => comp.map((c) => c.value).join(" ").trim().split(" "));
    module.exports = toComparators;
  }
});

// node_modules/semver/ranges/max-satisfying.js
var require_max_satisfying = __commonJS({
  "node_modules/semver/ranges/max-satisfying.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var maxSatisfying = (versions, range, options) => {
      let max = null;
      let maxSV = null;
      let rangeObj = null;
      try {
        rangeObj = new Range(range, options);
      } catch (er) {
        return null;
      }
      versions.forEach((v) => {
        if (rangeObj.test(v)) {
          if (!max || maxSV.compare(v) === -1) {
            max = v;
            maxSV = new SemVer(max, options);
          }
        }
      });
      return max;
    };
    module.exports = maxSatisfying;
  }
});

// node_modules/semver/ranges/min-satisfying.js
var require_min_satisfying = __commonJS({
  "node_modules/semver/ranges/min-satisfying.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var minSatisfying = (versions, range, options) => {
      let min = null;
      let minSV = null;
      let rangeObj = null;
      try {
        rangeObj = new Range(range, options);
      } catch (er) {
        return null;
      }
      versions.forEach((v) => {
        if (rangeObj.test(v)) {
          if (!min || minSV.compare(v) === 1) {
            min = v;
            minSV = new SemVer(min, options);
          }
        }
      });
      return min;
    };
    module.exports = minSatisfying;
  }
});

// node_modules/semver/ranges/min-version.js
var require_min_version = __commonJS({
  "node_modules/semver/ranges/min-version.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var gt = require_gt();
    var minVersion = (range, loose) => {
      range = new Range(range, loose);
      let minver = new SemVer("0.0.0");
      if (range.test(minver)) {
        return minver;
      }
      minver = new SemVer("0.0.0-0");
      if (range.test(minver)) {
        return minver;
      }
      minver = null;
      for (let i = 0; i < range.set.length; ++i) {
        const comparators = range.set[i];
        let setMin = null;
        comparators.forEach((comparator) => {
          const compver = new SemVer(comparator.semver.version);
          switch (comparator.operator) {
            case ">":
              if (compver.prerelease.length === 0) {
                compver.patch++;
              } else {
                compver.prerelease.push(0);
              }
              compver.raw = compver.format();
            /* fallthrough */
            case "":
            case ">=":
              if (!setMin || gt(compver, setMin)) {
                setMin = compver;
              }
              break;
            case "<":
            case "<=":
              break;
            /* istanbul ignore next */
            default:
              throw new Error(`Unexpected operation: ${comparator.operator}`);
          }
        });
        if (setMin && (!minver || gt(minver, setMin))) {
          minver = setMin;
        }
      }
      if (minver && range.test(minver)) {
        return minver;
      }
      return null;
    };
    module.exports = minVersion;
  }
});

// node_modules/semver/ranges/valid.js
var require_valid2 = __commonJS({
  "node_modules/semver/ranges/valid.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var validRange = (range, options) => {
      try {
        return new Range(range, options).range || "*";
      } catch (er) {
        return null;
      }
    };
    module.exports = validRange;
  }
});

// node_modules/semver/ranges/outside.js
var require_outside = __commonJS({
  "node_modules/semver/ranges/outside.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var Comparator = require_comparator();
    var { ANY } = Comparator;
    var Range = require_range();
    var satisfies = require_satisfies();
    var gt = require_gt();
    var lt = require_lt();
    var lte = require_lte();
    var gte = require_gte();
    var outside = (version, range, hilo, options) => {
      version = new SemVer(version, options);
      range = new Range(range, options);
      let gtfn, ltefn, ltfn, comp, ecomp;
      switch (hilo) {
        case ">":
          gtfn = gt;
          ltefn = lte;
          ltfn = lt;
          comp = ">";
          ecomp = ">=";
          break;
        case "<":
          gtfn = lt;
          ltefn = gte;
          ltfn = gt;
          comp = "<";
          ecomp = "<=";
          break;
        default:
          throw new TypeError('Must provide a hilo val of "<" or ">"');
      }
      if (satisfies(version, range, options)) {
        return false;
      }
      for (let i = 0; i < range.set.length; ++i) {
        const comparators = range.set[i];
        let high = null;
        let low = null;
        comparators.forEach((comparator) => {
          if (comparator.semver === ANY) {
            comparator = new Comparator(">=0.0.0");
          }
          high = high || comparator;
          low = low || comparator;
          if (gtfn(comparator.semver, high.semver, options)) {
            high = comparator;
          } else if (ltfn(comparator.semver, low.semver, options)) {
            low = comparator;
          }
        });
        if (high.operator === comp || high.operator === ecomp) {
          return false;
        }
        if ((!low.operator || low.operator === comp) && ltefn(version, low.semver)) {
          return false;
        } else if (low.operator === ecomp && ltfn(version, low.semver)) {
          return false;
        }
      }
      return true;
    };
    module.exports = outside;
  }
});

// node_modules/semver/ranges/gtr.js
var require_gtr = __commonJS({
  "node_modules/semver/ranges/gtr.js"(exports, module) {
    "use strict";
    var outside = require_outside();
    var gtr = (version, range, options) => outside(version, range, ">", options);
    module.exports = gtr;
  }
});

// node_modules/semver/ranges/ltr.js
var require_ltr = __commonJS({
  "node_modules/semver/ranges/ltr.js"(exports, module) {
    "use strict";
    var outside = require_outside();
    var ltr = (version, range, options) => outside(version, range, "<", options);
    module.exports = ltr;
  }
});

// node_modules/semver/ranges/intersects.js
var require_intersects = __commonJS({
  "node_modules/semver/ranges/intersects.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var intersects = (r1, r2, options) => {
      r1 = new Range(r1, options);
      r2 = new Range(r2, options);
      return r1.intersects(r2, options);
    };
    module.exports = intersects;
  }
});

// node_modules/semver/ranges/simplify.js
var require_simplify = __commonJS({
  "node_modules/semver/ranges/simplify.js"(exports, module) {
    "use strict";
    var satisfies = require_satisfies();
    var compare = require_compare();
    module.exports = (versions, range, options) => {
      const set = [];
      let first = null;
      let prev = null;
      const v = versions.sort((a, b) => compare(a, b, options));
      for (const version of v) {
        const included = satisfies(version, range, options);
        if (included) {
          prev = version;
          if (!first) {
            first = version;
          }
        } else {
          if (prev) {
            set.push([first, prev]);
          }
          prev = null;
          first = null;
        }
      }
      if (first) {
        set.push([first, null]);
      }
      const ranges = [];
      for (const [min, max] of set) {
        if (min === max) {
          ranges.push(min);
        } else if (!max && min === v[0]) {
          ranges.push("*");
        } else if (!max) {
          ranges.push(`>=${min}`);
        } else if (min === v[0]) {
          ranges.push(`<=${max}`);
        } else {
          ranges.push(`${min} - ${max}`);
        }
      }
      const simplified = ranges.join(" || ");
      const original = typeof range.raw === "string" ? range.raw : String(range);
      return simplified.length < original.length ? simplified : range;
    };
  }
});

// node_modules/semver/ranges/subset.js
var require_subset = __commonJS({
  "node_modules/semver/ranges/subset.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var Comparator = require_comparator();
    var { ANY } = Comparator;
    var satisfies = require_satisfies();
    var compare = require_compare();
    var subset = (sub, dom, options = {}) => {
      if (sub === dom) {
        return true;
      }
      sub = new Range(sub, options);
      dom = new Range(dom, options);
      let sawNonNull = false;
      OUTER: for (const simpleSub of sub.set) {
        for (const simpleDom of dom.set) {
          const isSub = simpleSubset(simpleSub, simpleDom, options);
          sawNonNull = sawNonNull || isSub !== null;
          if (isSub) {
            continue OUTER;
          }
        }
        if (sawNonNull) {
          return false;
        }
      }
      return true;
    };
    var minimumVersionWithPreRelease = [new Comparator(">=0.0.0-0")];
    var minimumVersion = [new Comparator(">=0.0.0")];
    var simpleSubset = (sub, dom, options) => {
      if (sub === dom) {
        return true;
      }
      if (sub.length === 1 && sub[0].semver === ANY) {
        if (dom.length === 1 && dom[0].semver === ANY) {
          return true;
        } else if (options.includePrerelease) {
          sub = minimumVersionWithPreRelease;
        } else {
          sub = minimumVersion;
        }
      }
      if (dom.length === 1 && dom[0].semver === ANY) {
        if (options.includePrerelease) {
          return true;
        } else {
          dom = minimumVersion;
        }
      }
      const eqSet = /* @__PURE__ */ new Set();
      let gt, lt;
      for (const c of sub) {
        if (c.operator === ">" || c.operator === ">=") {
          gt = higherGT(gt, c, options);
        } else if (c.operator === "<" || c.operator === "<=") {
          lt = lowerLT(lt, c, options);
        } else {
          eqSet.add(c.semver);
        }
      }
      if (eqSet.size > 1) {
        return null;
      }
      let gtltComp;
      if (gt && lt) {
        gtltComp = compare(gt.semver, lt.semver, options);
        if (gtltComp > 0) {
          return null;
        } else if (gtltComp === 0 && (gt.operator !== ">=" || lt.operator !== "<=")) {
          return null;
        }
      }
      for (const eq of eqSet) {
        if (gt && !satisfies(eq, String(gt), options)) {
          return null;
        }
        if (lt && !satisfies(eq, String(lt), options)) {
          return null;
        }
        for (const c of dom) {
          if (!satisfies(eq, String(c), options)) {
            return false;
          }
        }
        return true;
      }
      let higher, lower;
      let hasDomLT, hasDomGT;
      let needDomLTPre = lt && !options.includePrerelease && lt.semver.prerelease.length ? lt.semver : false;
      let needDomGTPre = gt && !options.includePrerelease && gt.semver.prerelease.length ? gt.semver : false;
      if (needDomLTPre && needDomLTPre.prerelease.length === 1 && lt.operator === "<" && needDomLTPre.prerelease[0] === 0) {
        needDomLTPre = false;
      }
      for (const c of dom) {
        hasDomGT = hasDomGT || c.operator === ">" || c.operator === ">=";
        hasDomLT = hasDomLT || c.operator === "<" || c.operator === "<=";
        if (gt) {
          if (needDomGTPre) {
            if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomGTPre.major && c.semver.minor === needDomGTPre.minor && c.semver.patch === needDomGTPre.patch) {
              needDomGTPre = false;
            }
          }
          if (c.operator === ">" || c.operator === ">=") {
            higher = higherGT(gt, c, options);
            if (higher === c && higher !== gt) {
              return false;
            }
          } else if (gt.operator === ">=" && !c.test(gt.semver)) {
            return false;
          }
        }
        if (lt) {
          if (needDomLTPre) {
            if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomLTPre.major && c.semver.minor === needDomLTPre.minor && c.semver.patch === needDomLTPre.patch) {
              needDomLTPre = false;
            }
          }
          if (c.operator === "<" || c.operator === "<=") {
            lower = lowerLT(lt, c, options);
            if (lower === c && lower !== lt) {
              return false;
            }
          } else if (lt.operator === "<=" && !c.test(lt.semver)) {
            return false;
          }
        }
        if (!c.operator && (lt || gt) && gtltComp !== 0) {
          return false;
        }
      }
      if (gt && hasDomLT && !lt && gtltComp !== 0) {
        return false;
      }
      if (lt && hasDomGT && !gt && gtltComp !== 0) {
        return false;
      }
      if (needDomGTPre || needDomLTPre) {
        return false;
      }
      return true;
    };
    var higherGT = (a, b, options) => {
      if (!a) {
        return b;
      }
      const comp = compare(a.semver, b.semver, options);
      return comp > 0 ? a : comp < 0 ? b : b.operator === ">" && a.operator === ">=" ? b : a;
    };
    var lowerLT = (a, b, options) => {
      if (!a) {
        return b;
      }
      const comp = compare(a.semver, b.semver, options);
      return comp < 0 ? a : comp > 0 ? b : b.operator === "<" && a.operator === "<=" ? b : a;
    };
    module.exports = subset;
  }
});

// node_modules/semver/index.js
var require_semver2 = __commonJS({
  "node_modules/semver/index.js"(exports, module) {
    "use strict";
    var internalRe = require_re();
    var constants = require_constants();
    var SemVer = require_semver();
    var identifiers = require_identifiers();
    var parse = require_parse();
    var valid = require_valid();
    var clean = require_clean();
    var inc = require_inc();
    var diff = require_diff();
    var major = require_major();
    var minor = require_minor();
    var patch = require_patch();
    var prerelease = require_prerelease();
    var compare = require_compare();
    var rcompare = require_rcompare();
    var compareLoose = require_compare_loose();
    var compareBuild = require_compare_build();
    var sort = require_sort();
    var rsort = require_rsort();
    var gt = require_gt();
    var lt = require_lt();
    var eq = require_eq();
    var neq = require_neq();
    var gte = require_gte();
    var lte = require_lte();
    var cmp = require_cmp();
    var coerce = require_coerce();
    var truncate = require_truncate();
    var Comparator = require_comparator();
    var Range = require_range();
    var satisfies = require_satisfies();
    var toComparators = require_to_comparators();
    var maxSatisfying = require_max_satisfying();
    var minSatisfying = require_min_satisfying();
    var minVersion = require_min_version();
    var validRange = require_valid2();
    var outside = require_outside();
    var gtr = require_gtr();
    var ltr = require_ltr();
    var intersects = require_intersects();
    var simplifyRange = require_simplify();
    var subset = require_subset();
    module.exports = {
      parse,
      valid,
      clean,
      inc,
      diff,
      major,
      minor,
      patch,
      prerelease,
      compare,
      rcompare,
      compareLoose,
      compareBuild,
      sort,
      rsort,
      gt,
      lt,
      eq,
      neq,
      gte,
      lte,
      cmp,
      coerce,
      truncate,
      Comparator,
      Range,
      satisfies,
      toComparators,
      maxSatisfying,
      minSatisfying,
      minVersion,
      validRange,
      outside,
      gtr,
      ltr,
      intersects,
      simplifyRange,
      subset,
      SemVer,
      re: internalRe.re,
      src: internalRe.src,
      tokens: internalRe.t,
      SEMVER_SPEC_VERSION: constants.SEMVER_SPEC_VERSION,
      RELEASE_TYPES: constants.RELEASE_TYPES,
      compareIdentifiers: identifiers.compareIdentifiers,
      rcompareIdentifiers: identifiers.rcompareIdentifiers
    };
  }
});

// src/config.ts
var DEFAULT_FETCH_TIMEOUT_MS = 8e3;
var DEFAULT_REFRESH_INTERVAL_MS = 15 * 6e4;
function boundedNumber(value, fallback, min, max) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}
function normalizeConfig(raw) {
  const source = raw !== null && typeof raw === "object" ? raw : {};
  const urlsInput = source.registryUrls;
  const candidates = typeof urlsInput === "string" ? [urlsInput] : Array.isArray(urlsInput) ? urlsInput : [];
  const seen = /* @__PURE__ */ new Set();
  const registryUrls = [];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") {
      console.warn("[dsh-plugin-guardian-pro] \u5FFD\u7565\u975E\u5B57\u7B26\u4E32\u7C7B\u578B\u7684 registry URL");
      continue;
    }
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    try {
      const url = new URL(trimmed);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        console.warn(`[dsh-plugin-guardian-pro] \u5FFD\u7565\u975E http(s) registry URL: ${trimmed}`);
        continue;
      }
      const normalized = url.toString();
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      registryUrls.push(normalized);
    } catch {
      console.warn(`[dsh-plugin-guardian-pro] \u5FFD\u7565\u65E0\u6CD5\u89E3\u6790\u7684 registry URL: ${trimmed}`);
    }
  }
  return {
    registryUrls,
    fetchTimeoutMs: boundedNumber(
      source.fetchTimeoutMs,
      DEFAULT_FETCH_TIMEOUT_MS,
      1e3,
      6e4
    ),
    refreshIntervalMs: boundedNumber(
      source.refreshIntervalMs,
      DEFAULT_REFRESH_INTERVAL_MS,
      15e3,
      24 * 60 * 6e4
    )
  };
}

// src/context.ts
function getService(ctx, name2) {
  try {
    if (typeof ctx.get === "function") {
      const value = ctx.get(name2);
      if (value !== void 0 && value !== null) return value;
    }
  } catch {
  }
  const direct = ctx[name2];
  if (direct !== void 0 && direct !== null) return direct;
  return void 0;
}

// src/doctor.ts
var import_semver = __toESM(require_semver2(), 1);
import { access as access2 } from "node:fs/promises";
import path2 from "node:path";

// src/http.ts
async function fetchJson(url, timeoutMs, maxBytes = 5e6) {
  if (typeof fetch !== "function") {
    throw new Error("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301 fetch");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  try {
    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        "user-agent": "dsh-plugin-guardian-pro/0.1.0"
      },
      redirect: "follow",
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    }
    const text2 = await response.text();
    if (Buffer.byteLength(text2, "utf8") > maxBytes) {
      throw new Error(`\u54CD\u5E94\u8D85\u8FC7 ${Math.round(maxBytes / 1e6)}MB \u4E0A\u9650`);
    }
    try {
      return JSON.parse(text2);
    } catch {
      throw new Error("\u54CD\u5E94\u4E0D\u662F\u5408\u6CD5 JSON");
    }
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`\u8BF7\u6C42\u8D85\u65F6\uFF08${timeoutMs}ms\uFF09`);
    }
    throw error instanceof Error ? error : new Error(String(error));
  } finally {
    clearTimeout(timer);
  }
}

// src/profile.ts
import { access, readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
async function readPackageJsonAt(dir) {
  const manifestPath = path.join(dir, "package.json");
  const text2 = await readFile(manifestPath, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(text2);
  } catch {
    throw new Error(`\u65E0\u6CD5\u89E3\u6790 ${manifestPath}\uFF08\u4E0D\u662F\u5408\u6CD5 JSON\uFF09`);
  }
  if (!isRecord(parsed)) {
    throw new Error(`${manifestPath} \u5FC5\u987B\u662F JSON \u5BF9\u8C61`);
  }
  return { dir, manifest: parsed, manifestPath };
}
async function resolveLocalPackage(inputPath) {
  const absolute = path.resolve(inputPath);
  let info;
  try {
    info = await stat(absolute);
  } catch {
    throw new Error(`\u8DEF\u5F84\u4E0D\u5B58\u5728: ${absolute}`);
  }
  if (info.isFile()) {
    if (path.basename(absolute) !== "package.json") {
      throw new Error(`\u8DEF\u5F84\u5FC5\u987B\u662F\u5305\u76EE\u5F55\u6216 package.json: ${absolute}`);
    }
    const dir = path.dirname(absolute);
    const text2 = await readFile(absolute, "utf8");
    let parsed;
    try {
      parsed = JSON.parse(text2);
    } catch {
      throw new Error(`\u65E0\u6CD5\u89E3\u6790 ${absolute}\uFF08\u4E0D\u662F\u5408\u6CD5 JSON\uFF09`);
    }
    if (!isRecord(parsed)) throw new Error(`${absolute} \u5FC5\u987B\u662F JSON \u5BF9\u8C61`);
    return { dir, manifest: parsed, manifestPath: absolute };
  }
  if (!info.isDirectory()) {
    throw new Error(`\u8DEF\u5F84\u4E0D\u662F\u76EE\u5F55: ${absolute}`);
  }
  return readPackageJsonAt(absolute);
}
async function resolveProfile(ctx) {
  const contextProfile = getService(ctx, "profileContext");
  if (contextProfile && typeof contextProfile.name === "string" && contextProfile.name && typeof contextProfile.dir === "string" && contextProfile.dir) {
    return { name: contextProfile.name, dir: contextProfile.dir, source: "ctx" };
  }
  const envDir = process.env.DSH_PROFILE_DIR;
  const envName = process.env.DSH_PROFILE;
  if (envDir) {
    return {
      name: envName || path.basename(envDir),
      dir: envDir,
      source: "env"
    };
  }
  if (envName) {
    const home2 = process.env.DSH_HOME || path.join(os.homedir(), ".dsh");
    return {
      name: envName,
      dir: path.join(home2, "profiles", envName),
      source: "env"
    };
  }
  const home = process.env.DSH_HOME || path.join(os.homedir(), ".dsh");
  const guessed = path.join(home, "profiles", "desktop");
  try {
    await access(guessed);
    return { name: "desktop", dir: guessed, source: "fallback" };
  } catch {
    return { name: null, dir: null, source: "none" };
  }
}
function readStringArray(value) {
  if (!Array.isArray(value)) return null;
  const strings = value.filter((item) => typeof item === "string");
  return strings;
}
function parsePatchPackageNames(text2) {
  const names = [];
  const seen = /* @__PURE__ */ new Set();
  for (const line of text2.split(/\r?\n/)) {
    const match = /^\s*(?:-\s*)?name:\s*['"]?([^'"\s#]+)['"]?/.exec(line);
    if (!match) continue;
    const name2 = match[1];
    if (!name2 || name2.startsWith("@deepseek-ai/")) continue;
    if (seen.has(name2)) continue;
    seen.add(name2);
    names.push(name2);
  }
  return names;
}
function isCoreBundleName(name2) {
  return name2 === "@deepseek-ai/dsh-base" || name2 === "@deepseek-ai/dsh-web-app" || name2 === "@deepseek-ai/dsh";
}
function packageManifestPath(profileDir, packageName) {
  const parts = packageName.split("/");
  if (parts.length === 0 || parts.length > 2 || parts.some(
    (part) => !part || part === "." || part === ".." || part.includes("\\") || part.includes("\0")
  )) {
    return null;
  }
  return path.join(profileDir, "node_modules", ...parts, "package.json");
}
async function loadProfile(ctx) {
  const location = await resolveProfile(ctx);
  const errors = [];
  if (!location.dir) {
    return {
      ...location,
      error: "\u672A\u627E\u5230\u5F53\u524D profile \u76EE\u5F55\uFF08profileContext \u4E0E DSH_PROFILE_DIR \u5747\u4E0D\u53EF\u7528\uFF09",
      plugins: []
    };
  }
  const profileDir = location.dir;
  let manifest = null;
  try {
    manifest = (await readPackageJsonAt(profileDir)).manifest;
  } catch (error) {
    errors.push(`\u8BFB\u53D6 profile manifest \u5931\u8D25: ${errorMessage(error)}`);
  }
  let candidateNames = [];
  let usedPatchFallback = false;
  let manifestHasBundles = false;
  if (manifest) {
    const dsh = isRecord(manifest.dsh) ? manifest.dsh : null;
    const profileInfo = dsh && isRecord(dsh.profile) ? dsh.profile : null;
    const bundles = readStringArray(profileInfo?.bundles);
    if (bundles !== null) {
      manifestHasBundles = true;
      candidateNames = bundles;
    } else {
      const dependencies = isRecord(manifest.dependencies) ? Object.keys(manifest.dependencies) : [];
      if (dependencies.length > 0) {
        candidateNames = dependencies;
        errors.push("profile manifest \u7F3A\u5C11 dsh.profile.bundles\uFF0C\u5DF2\u964D\u7EA7\u4F7F\u7528 dependencies");
      }
    }
  }
  if (!manifestHasBundles && candidateNames.length === 0) {
    try {
      const patchText = await readFile(path.join(profileDir, "cordis.patch.yml"), "utf8");
      candidateNames = parsePatchPackageNames(patchText);
      usedPatchFallback = true;
      if (candidateNames.length === 0) {
        errors.push("cordis.patch.yml \u4E2D\u672A\u89E3\u6790\u51FA\u63D2\u4EF6\u5305\u540D");
      } else {
        errors.push("\u5DF2\u964D\u7EA7\u4F7F\u7528 cordis.patch.yml \u8FD1\u4F3C\u83B7\u53D6\u5DF2\u52A0\u8F7D\u63D2\u4EF6\u5217\u8868");
      }
    } catch (error) {
      errors.push(`\u8BFB\u53D6 cordis.patch.yml \u5931\u8D25: ${errorMessage(error)}`);
    }
  }
  const seen = /* @__PURE__ */ new Set();
  const plugins = [];
  for (const rawName of candidateNames) {
    const packageName = rawName.trim();
    if (!packageName || seen.has(packageName)) continue;
    seen.add(packageName);
    if (isCoreBundleName(packageName)) continue;
    const manifestPath = packageManifestPath(profileDir, packageName);
    let pluginManifest = null;
    let resolvedPath = manifestPath;
    if (manifestPath) {
      try {
        pluginManifest = (await readPackageJsonAt(path.dirname(manifestPath))).manifest;
      } catch {
        pluginManifest = null;
      }
    }
    if (!pluginManifest && usedPatchFallback) continue;
    if (!pluginManifest) resolvedPath = null;
    const version = pluginManifest && typeof pluginManifest.version === "string" ? pluginManifest.version : null;
    plugins.push({
      packageName,
      version,
      manifest: pluginManifest,
      manifestPath: resolvedPath
    });
  }
  return {
    ...location,
    error: errors.length > 0 ? errors.join("\uFF1B") : null,
    plugins
  };
}
async function findInstalledPackage(ctx, packageName) {
  const location = await resolveProfile(ctx);
  if (!location.dir) return null;
  const manifestPath = packageManifestPath(location.dir, packageName);
  if (!manifestPath) return null;
  try {
    return await readPackageJsonAt(path.dirname(manifestPath));
  } catch {
    return null;
  }
}

// src/inspect.ts
function nonEmptyString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
function inspectDshBundle(manifest) {
  const dsh = isRecord(manifest.dsh) ? manifest.dsh : null;
  if (!dsh || dsh.bundle === void 0 || dsh.bundle === null) {
    return {
      present: false,
      valid: false,
      patchRefs: [],
      reason: "package.json \u7F3A\u5C11 dsh.bundle \u5B57\u6BB5"
    };
  }
  const bundle = dsh.bundle;
  if (typeof bundle === "string") {
    const ref = nonEmptyString(bundle);
    if (!ref) {
      return {
        present: true,
        valid: false,
        patchRefs: [],
        reason: "dsh.bundle \u662F\u7A7A\u5B57\u7B26\u4E32"
      };
    }
    return {
      present: true,
      valid: true,
      patchRefs: [ref],
      reason: `dsh.bundle \u6307\u5B9A\u4E86 patch \u6587\u4EF6 ${ref}`
    };
  }
  if (!isRecord(bundle)) {
    return {
      present: true,
      valid: false,
      patchRefs: [],
      reason: "dsh.bundle \u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u6216\u5305\u542B patch \u7684\u5BF9\u8C61"
    };
  }
  const patch = bundle.patch;
  let refs = [];
  if (typeof patch === "string") {
    const ref = nonEmptyString(patch);
    if (!ref) {
      return {
        present: true,
        valid: false,
        patchRefs: [],
        reason: "dsh.bundle.patch \u662F\u7A7A\u5B57\u7B26\u4E32"
      };
    }
    refs = [ref];
  } else if (Array.isArray(patch)) {
    const invalid = patch.some((item) => !nonEmptyString(item));
    if (patch.length === 0 || invalid) {
      return {
        present: true,
        valid: false,
        patchRefs: [],
        reason: "dsh.bundle.patch \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32\u6570\u7EC4"
      };
    }
    refs = patch.map((item) => item.trim());
  } else {
    return {
      present: true,
      valid: false,
      patchRefs: [],
      reason: "dsh.bundle.patch \u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u6216\u5B57\u7B26\u4E32\u6570\u7EC4"
    };
  }
  return {
    present: true,
    valid: true,
    patchRefs: refs,
    reason: `dsh.bundle.patch \u58F0\u660E\u4E86 ${refs.length} \u4E2A\u6587\u4EF6`
  };
}
var DSH_PACKAGE_PATTERN = /^(?:@deepseek-ai\/|dsh(?:-|$)|deepseek-harness(?:-|$))/;
function inspectDshDependencies(manifest) {
  const sections = ["dependencies", "peerDependencies", "optionalDependencies"];
  const found = /* @__PURE__ */ new Set();
  for (const section of sections) {
    const value = manifest[section];
    if (!isRecord(value)) continue;
    for (const name2 of Object.keys(value)) {
      if (DSH_PACKAGE_PATTERN.test(name2)) found.add(name2);
    }
  }
  const names = [...found].sort();
  if (names.length === 0) {
    return {
      found: false,
      names: [],
      reason: "dependencies / peerDependencies / optionalDependencies \u4E2D\u672A\u627E\u5230 DSH \u76F8\u5173\u5305"
    };
  }
  return {
    found: true,
    names,
    reason: `\u68C0\u6D4B\u5230 DSH \u76F8\u5173\u4F9D\u8D56: ${names.join(", ")}`
  };
}
function readPackageFingerprint(manifest) {
  const dsh = isRecord(manifest.dsh) ? manifest.dsh : null;
  const bundle = dsh && isRecord(dsh.bundle) ? dsh.bundle : null;
  const dist = isRecord(manifest.dist) ? manifest.dist : null;
  const dshDist = dsh && isRecord(dsh.dist) ? dsh.dist : null;
  const candidates = [
    manifest.signatureFingerprint,
    manifest.fingerprint,
    dsh?.signatureFingerprint,
    dsh?.fingerprint,
    bundle?.signatureFingerprint,
    dist?.integrity,
    dshDist?.integrity
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return null;
}

// src/doctor.ts
function check(id, title, status, reason) {
  return { id, title, status, passed: status === "pass", reason };
}
function emptyResult(message, registryStore, extra = {}) {
  const snapshot = registryStore.snapshot();
  return {
    passed: false,
    packageName: extra.packageName ?? null,
    version: extra.version ?? null,
    source: extra.source ?? "none",
    checks: [check("target", "\u76EE\u6807\u89E3\u6790", "fail", message)],
    summary: `\u672A\u6267\u884C\u4F53\u68C0\uFF1A${message}`,
    registry: {
      configured: snapshot.configured,
      matched: false,
      range: null,
      lastVerifiedAt: null
    }
  };
}
function targetFromPackage(name2, manifest, dir, source) {
  const manifestName = typeof manifest.name === "string" && manifest.name.trim() ? manifest.name.trim() : name2;
  const version = typeof manifest.version === "string" && manifest.version.trim() ? manifest.version.trim() : null;
  return { packageName: manifestName, version, manifest, dir, source };
}
function npmBaseUrl(packageName) {
  return `https://registry.npmjs.org/${encodeURIComponent(packageName)}`;
}
async function resolveNpmTarget(packageName, version, timeoutMs) {
  if (version) {
    const range = import_semver.default.validRange(version);
    if (!range) throw new Error(`version \u4E0D\u662F\u5408\u6CD5\u7684 semver \u7248\u672C\u6216\u8303\u56F4: ${version}`);
    if (!import_semver.default.valid(version)) {
      const packument = await fetchJson(npmBaseUrl(packageName), timeoutMs);
      if (!isRecord(packument) || !isRecord(packument.versions)) {
        throw new Error("npm packument \u7F3A\u5C11 versions \u5B57\u6BB5");
      }
      const versions = Object.keys(packument.versions);
      const selected = import_semver.default.maxSatisfying(versions, range, { includePrerelease: true });
      if (!selected) throw new Error(`npm \u4E0A\u6CA1\u6709\u6EE1\u8DB3 ${version} \u7684\u7248\u672C`);
      const manifest3 = packument.versions[selected];
      if (!isRecord(manifest3)) throw new Error("npm packument \u4E2D\u76EE\u6807\u7248\u672C\u4E0D\u662F\u5408\u6CD5 manifest");
      return targetFromPackage(packageName, manifest3, null, "npm");
    }
    const manifest2 = await fetchJson(
      `${npmBaseUrl(packageName)}/${encodeURIComponent(version)}`,
      timeoutMs
    );
    if (!isRecord(manifest2)) throw new Error("npm \u8FD4\u56DE\u7684\u7248\u672C manifest \u4E0D\u662F JSON \u5BF9\u8C61");
    return targetFromPackage(packageName, manifest2, null, "npm");
  }
  const manifest = await fetchJson(`${npmBaseUrl(packageName)}/latest`, timeoutMs);
  if (!isRecord(manifest)) throw new Error("npm \u8FD4\u56DE\u7684 latest manifest \u4E0D\u662F JSON \u5BF9\u8C61");
  return targetFromPackage(packageName, manifest, null, "npm");
}
async function verifyPatchFiles(dir, refs) {
  const missing = [];
  for (const ref of refs) {
    const target = path2.resolve(dir, ref);
    const relative = path2.relative(dir, target);
    if (relative.startsWith("..") || path2.isAbsolute(relative)) {
      return { ok: false, reason: `dsh.bundle \u5F15\u7528\u4E86\u5305\u76EE\u5F55\u4E4B\u5916\u7684\u8DEF\u5F84: ${ref}` };
    }
    try {
      await access2(target);
    } catch {
      missing.push(ref);
    }
  }
  if (missing.length > 0) {
    return { ok: false, reason: `dsh.bundle.patch \u6307\u5411\u7684\u6587\u4EF6\u4E0D\u5B58\u5728: ${missing.join(", ")}` };
  }
  return { ok: true, reason: "dsh.bundle \u58F0\u660E\u5F62\u6001\u6B63\u786E\uFF0C\u4E14\u5F15\u7528\u7684 patch \u6587\u4EF6\u5B58\u5728" };
}
function entryFor(registry, packageName, version) {
  return registry.findEntry(packageName, version ?? void 0);
}
var DOCTOR_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: true
};
var DOCTOR_PARAMETERS_SCHEMA = {
  type: "object",
  description: "\u5B89\u88C5\u524D\u7ED3\u6784\u6821\u9A8C\u3002packageName \u4E0E path \u4E8C\u9009\u4E00\u3002",
  properties: {
    packageName: {
      type: "string",
      description: "\u8981\u68C0\u67E5\u7684 npm \u5305\u540D\uFF08\u4F8B\u5982 dsh-some-plugin\uFF09\u3002\u4E0E path \u4E8C\u9009\u4E00\u3002"
    },
    path: {
      type: "string",
      description: "\u672C\u5730\u63D2\u4EF6\u5305\u76EE\u5F55\u6216 package.json \u8DEF\u5F84\uFF08\u76F8\u5BF9\u8DEF\u5F84\u6309\u5F53\u524D\u4F1A\u8BDD\u5DE5\u4F5C\u76EE\u5F55\u89E3\u6790\uFF09\u3002\u4E0E packageName \u4E8C\u9009\u4E00\u3002"
    },
    version: {
      type: "string",
      description: "\u53EF\u9009\u7684 semver \u7248\u672C\u6216\u8303\u56F4\uFF0C\u4EC5\u7528\u4E8E packageName \u6A21\u5F0F\uFF1B\u7F3A\u7701\u65F6\u4F7F\u7528\u5DF2\u5B89\u88C5\u7248\u672C\u6216 npm latest\u3002"
    }
  },
  additionalProperties: false
};
function statusLabel(status) {
  if (status === "pass") return "\u901A\u8FC7";
  if (status === "fail") return "\u4E0D\u901A\u8FC7";
  return "\u672A\u68C0\u67E5";
}
function renderDoctorResult(_args, value) {
  if (!isRecord(value) || !Array.isArray(value.checks)) {
    return [{ type: "text", text: JSON.stringify(value, null, 2) }];
  }
  const result = value;
  const lines = [
    `## \u63D2\u4EF6\u5B89\u88C5\u524D\u8BCA\u65AD\uFF1A${result.passed ? "\u901A\u8FC7" : "\u4E0D\u901A\u8FC7"}`,
    "",
    `- \u5305\uFF1A${result.packageName ?? "\u672A\u77E5"}`,
    `- \u7248\u672C\uFF1A${result.version ?? "\u672A\u77E5"}`,
    `- \u6765\u6E90\uFF1A${result.source}`,
    `- \u6458\u8981\uFF1A${result.summary}`,
    "",
    "### \u9010\u9879\u68C0\u67E5"
  ];
  for (const item of result.checks) {
    lines.push(`- [${statusLabel(item.status)}] ${item.title} \u2014 ${item.reason}`);
  }
  if (result.registry?.matched) {
    lines.push(
      "",
      `- registry \u8303\u56F4\uFF1A${result.registry.range ?? "\u672A\u77E5"}`,
      `- registry \u6700\u8FD1\u6821\u9A8C\uFF1A${result.registry.lastVerifiedAt ?? "\u672A\u77E5"}`
    );
  }
  return [{ type: "text", text: lines.join("\n") }];
}
function createDoctorTool(ctx, registry, config) {
  return {
    name: "plugin_doctor",
    description: "\u5B89\u88C5\u524D\u7ED3\u6784\u6821\u9A8C\uFF08pre-install structural validation\uFF09\u3002\u5728\u5EFA\u8BAE\u7528\u6237\u5B89\u88C5\u3001\u542F\u7528\u6216\u4EA4\u4ED8\u67D0\u4E2A DSH \u63D2\u4EF6\u5305\u4E4B\u524D\u8C03\u7528\uFF1A\u68C0\u67E5\u76EE\u6807\u5305\u662F\u5426\u6709\u5408\u6CD5\u7684 dsh.bundle \u58F0\u660E\u3001\u662F\u5426\u5305\u542B DSH \u76F8\u5173\u4F9D\u8D56\u3001\u5F53\u524D\u7248\u672C\u662F\u5426\u843D\u5728 registry \u7684\u517C\u5BB9 versionRange \u5185\uFF0C\u5E76\u5728\u53EF\u8BFB\u53D6\u65F6\u6BD4\u5BF9 signatureFingerprint\u3002\u8FD4\u56DE\u201C\u901A\u8FC7/\u4E0D\u901A\u8FC7\u201D\u548C\u6BCF\u4E00\u9879\u68C0\u67E5\u7684\u5177\u4F53\u539F\u56E0\u3002\u672C\u5DE5\u5177\u53EA\u505A\u8BFB\u53D6\u548C\u8BCA\u65AD\uFF0C\u4E0D\u5B89\u88C5\u3001\u4E0D\u4FEE\u6539 profile\u3002\u51FA\u73B0\u4EE5\u4E0B\u60C5\u51B5\u5E94\u8C03\u7528\uFF1A\u7528\u6237\u7ED9\u4E86\u4E00\u4E2A\u63D2\u4EF6\u4ED3\u5E93\u6216\u672C\u5730\u5305\u8DEF\u5F84\u3001\u7528\u6237\u8BE2\u95EE\u67D0\u4E2A\u63D2\u4EF6\u80FD\u4E0D\u80FD\u88C5\u3001\u6216\u5B89\u88C5\u524D\u9700\u8981\u5148\u6392\u9664\u660E\u663E\u4E0D\u53EF\u7528\u7684\u5305\u3002",
    parameters: DOCTOR_PARAMETERS_SCHEMA,
    output: {
      schema: DOCTOR_OUTPUT_SCHEMA,
      render: renderDoctorResult
    },
    async execute(args) {
      try {
        if (!isRecord(args)) {
          return emptyResult("\u53C2\u6570\u5FC5\u987B\u662F\u5BF9\u8C61", registry);
        }
        const packageNameArg = typeof args.packageName === "string" ? args.packageName.trim() : "";
        const pathArg = typeof args.path === "string" ? args.path.trim() : "";
        const versionArg = typeof args.version === "string" ? args.version.trim() : "";
        if (!packageNameArg && !pathArg) {
          return emptyResult("\u5FC5\u987B\u63D0\u4F9B packageName \u6216 path \u4E4B\u4E00", registry);
        }
        if (packageNameArg && pathArg) {
          return emptyResult("packageName \u4E0E path \u53EA\u80FD\u63D0\u4F9B\u5176\u4E2D\u4E00\u4E2A", registry);
        }
        let resolved;
        let targetReason;
        try {
          if (pathArg) {
            const local = await resolveLocalPackage(pathArg);
            resolved = targetFromPackage(
              typeof local.manifest.name === "string" ? local.manifest.name : path2.basename(local.dir),
              local.manifest,
              local.dir,
              "local-path"
            );
            targetReason = `\u5DF2\u8BFB\u53D6\u672C\u5730\u5305 ${local.manifestPath}`;
          } else {
            const installed = await findInstalledPackage(ctx, packageNameArg);
            const installedVersion = installed && typeof installed.manifest.version === "string" ? installed.manifest.version : null;
            let useInstalled = false;
            if (installed) {
              if (!versionArg) {
                useInstalled = true;
              } else if (import_semver.default.valid(versionArg)) {
                useInstalled = installedVersion === versionArg;
              } else {
                const requestedRange = import_semver.default.validRange(versionArg);
                useInstalled = Boolean(
                  requestedRange && installedVersion && import_semver.default.satisfies(installedVersion, requestedRange, {
                    includePrerelease: true
                  })
                );
              }
            }
            if (installed && useInstalled) {
              resolved = targetFromPackage(
                packageNameArg,
                installed.manifest,
                installed.dir,
                "profile"
              );
              targetReason = `\u4F7F\u7528\u5F53\u524D profile \u5DF2\u5B89\u88C5\u7684\u5305 ${installed.manifestPath}`;
            } else {
              resolved = await resolveNpmTarget(
                packageNameArg,
                versionArg || void 0,
                config.fetchTimeoutMs
              );
              targetReason = `\u4ECE npm registry \u8BFB\u53D6 ${resolved.packageName}@${resolved.version ?? "latest"} \u7684 manifest`;
            }
          }
        } catch (error) {
          return emptyResult(`\u65E0\u6CD5\u89E3\u6790\u76EE\u6807\u5305\uFF1A${errorMessage(error)}`, registry, {
            packageName: packageNameArg || null
          });
        }
        const checks = [
          check("target", "\u76EE\u6807\u89E3\u6790", "pass", targetReason)
        ];
        const bundle = inspectDshBundle(resolved.manifest);
        if (!bundle.valid) {
          checks.push(check("dsh_bundle", "dsh.bundle \u58F0\u660E", "fail", bundle.reason));
        } else if (resolved.dir) {
          const files = await verifyPatchFiles(resolved.dir, bundle.patchRefs);
          checks.push(
            check(
              "dsh_bundle",
              "dsh.bundle \u58F0\u660E",
              files.ok ? "pass" : "fail",
              files.reason
            )
          );
        } else {
          checks.push(
            check(
              "dsh_bundle",
              "dsh.bundle \u58F0\u660E",
              "pass",
              `${bundle.reason}\uFF08npm manifest \u53EA\u6821\u9A8C\u58F0\u660E\u5F62\u6001\uFF0C\u672A\u4E0B\u8F7D\u5305\u6587\u4EF6\uFF09`
            )
          );
        }
        const deps = inspectDshDependencies(resolved.manifest);
        checks.push(
          check(
            "dsh_dependency",
            "DSH \u76F8\u5173\u4F9D\u8D56",
            deps.found ? "pass" : "fail",
            deps.reason
          )
        );
        let snapshot = registry.snapshot();
        if (snapshot.configured && (snapshot.sources.length === 0 || !snapshot.sources.some((source) => source.ok))) {
          try {
            await registry.refresh();
          } catch {
          }
          snapshot = registry.snapshot();
        }
        const entry = entryFor(registry, resolved.packageName, resolved.version);
        if (!snapshot.configured) {
          checks.push(
            check(
              "registry_compatibility",
              "registry \u7248\u672C\u517C\u5BB9\u8303\u56F4",
              "skip",
              "registry \u672A\u914D\u7F6E\uFF0C\u672A\u8FDB\u884C\u7248\u672C\u8303\u56F4\u68C0\u67E5"
            )
          );
        } else if (snapshot.sources.length === 0 || !snapshot.sources.some((source) => source.ok)) {
          checks.push(
            check(
              "registry_compatibility",
              "registry \u7248\u672C\u517C\u5BB9\u8303\u56F4",
              "skip",
              "registry \u5F53\u524D\u4E0D\u53EF\u7528\u6216\u62C9\u53D6\u5931\u8D25\uFF0C\u672A\u8FDB\u884C\u7248\u672C\u8303\u56F4\u68C0\u67E5"
            )
          );
        } else if (!entry) {
          checks.push(
            check(
              "registry_compatibility",
              "registry \u7248\u672C\u517C\u5BB9\u8303\u56F4",
              "skip",
              "registry \u4E2D\u6CA1\u6709\u8BE5\u5305\u7684\u6761\u76EE"
            )
          );
        } else if (!resolved.version) {
          checks.push(
            check(
              "registry_compatibility",
              "registry \u7248\u672C\u517C\u5BB9\u8303\u56F4",
              "skip",
              `registry \u58F0\u660E\u8303\u56F4\u4E3A ${entry.versionRange}\uFF0C\u4F46\u65E0\u6CD5\u786E\u5B9A\u76EE\u6807\u7248\u672C`
            )
          );
        } else if (!import_semver.default.valid(resolved.version)) {
          checks.push(
            check(
              "registry_compatibility",
              "registry \u7248\u672C\u517C\u5BB9\u8303\u56F4",
              "skip",
              `\u76EE\u6807\u7248\u672C ${resolved.version} \u4E0D\u662F\u5408\u6CD5\u7684 semver`
            )
          );
        } else {
          const range = import_semver.default.validRange(entry.versionRange);
          if (!range) {
            checks.push(
              check(
                "registry_compatibility",
                "registry \u7248\u672C\u517C\u5BB9\u8303\u56F4",
                "skip",
                `registry \u4E2D\u7684 versionRange \u65E0\u6CD5\u89E3\u6790: ${entry.versionRange}`
              )
            );
          } else {
            const matches = import_semver.default.satisfies(resolved.version, range, {
              includePrerelease: true
            });
            checks.push(
              check(
                "registry_compatibility",
                "registry \u7248\u672C\u517C\u5BB9\u8303\u56F4",
                matches ? "pass" : "fail",
                matches ? `\u7248\u672C ${resolved.version} \u5728\u517C\u5BB9\u8303\u56F4 ${entry.versionRange} \u5185` : `\u7248\u672C ${resolved.version} \u4E0D\u5728\u517C\u5BB9\u8303\u56F4 ${entry.versionRange} \u5185`
              )
            );
          }
        }
        if (!entry?.signatureFingerprint) {
          checks.push(
            check(
              "signature_fingerprint",
              "\u7B7E\u540D\u6307\u7EB9\u6BD4\u5BF9",
              "skip",
              "registry \u6761\u76EE\u6CA1\u6709\u63D0\u4F9B signatureFingerprint"
            )
          );
        } else {
          const actual = readPackageFingerprint(resolved.manifest);
          if (!actual) {
            checks.push(
              check(
                "signature_fingerprint",
                "\u7B7E\u540D\u6307\u7EB9\u6BD4\u5BF9",
                "skip",
                "registry \u6761\u76EE\u63D0\u4F9B\u4E86\u6307\u7EB9\uFF0C\u4F46\u76EE\u6807\u5305\u672A\u66B4\u9732\u53EF\u8BFB\u53D6\u7684\u6307\u7EB9\u5B57\u6BB5"
              )
            );
          } else if (actual === entry.signatureFingerprint) {
            checks.push(
              check(
                "signature_fingerprint",
                "\u7B7E\u540D\u6307\u7EB9\u6BD4\u5BF9",
                "pass",
                "\u76EE\u6807\u5305\u6307\u7EB9\u4E0E registry \u6761\u76EE\u4E00\u81F4"
              )
            );
          } else {
            checks.push(
              check(
                "signature_fingerprint",
                "\u7B7E\u540D\u6307\u7EB9\u6BD4\u5BF9",
                "fail",
                `\u6307\u7EB9\u4E0D\u4E00\u81F4\uFF1Aregistry=${entry.signatureFingerprint}\uFF0C\u76EE\u6807\u5305=${actual}`
              )
            );
          }
        }
        const failed = checks.filter((item) => item.status === "fail");
        const passed = failed.length === 0;
        const skipped = checks.filter((item) => item.status === "skip").length;
        const summary = passed ? `\u901A\u8FC7\uFF08${checks.length - skipped}/${checks.length} \u9879\u901A\u8FC7\uFF0C${skipped} \u9879\u672A\u68C0\u67E5\uFF09` : `\u4E0D\u901A\u8FC7\uFF08${failed.length} \u9879\u5931\u8D25\uFF0C${failed.map((item) => item.title).join("\u3001")}\uFF09`;
        return {
          passed,
          packageName: resolved.packageName,
          version: resolved.version,
          source: resolved.source,
          checks,
          summary,
          registry: {
            configured: snapshot.configured,
            matched: Boolean(entry),
            range: entry?.versionRange ?? null,
            lastVerifiedAt: entry?.lastVerifiedAt ?? null
          }
        };
      } catch (error) {
        return emptyResult(`\u8BCA\u65AD\u8FC7\u7A0B\u51FA\u9519\uFF1A${errorMessage(error)}`, registry);
      }
    }
  };
}

// src/health.ts
var import_semver2 = __toESM(require_semver2(), 1);

// src/meta.ts
var PLUGIN_NAME = "dsh-plugin-guardian-pro";
var PLUGIN_VERSION = "0.1.0";

// src/health.ts
function registryState(snapshot) {
  if (!snapshot.configured) return "unconfigured";
  if (snapshot.sources.length === 0) return "loading";
  const okCount = snapshot.sources.filter((source) => source.ok).length;
  if (okCount === 0) return "error";
  if (okCount < snapshot.sources.length) return "partial";
  if (snapshot.entryCount === 0) return "empty";
  return "ready";
}
function localFacts(manifest) {
  if (!manifest) return { bundle: null, dependencies: null };
  return {
    bundle: inspectDshBundle(manifest),
    dependencies: inspectDshDependencies(manifest)
  };
}
function pluginHealth(plugin, entry) {
  const facts = localFacts(plugin.manifest);
  const version = plugin.version;
  const range = entry ? import_semver2.default.validRange(entry.versionRange) : null;
  const inRange = range && version && import_semver2.default.valid(version) ? import_semver2.default.satisfies(version, range, { includePrerelease: true }) : null;
  let status;
  let reason;
  if (!entry) {
    status = "unknown";
    reason = "registry \u4E2D\u6CA1\u6709\u8BE5\u5305\u7684\u6761\u76EE";
  } else if (!version) {
    status = "unknown";
    reason = "\u65E0\u6CD5\u786E\u5B9A\u5F53\u524D\u63D2\u4EF6\u7248\u672C";
  } else if (!import_semver2.default.valid(version)) {
    status = "unknown";
    reason = `\u5F53\u524D\u7248\u672C ${version} \u4E0D\u662F\u5408\u6CD5\u7684 semver`;
  } else if (inRange === null) {
    status = "unknown";
    reason = "registry \u6761\u76EE\u7684 versionRange \u65E0\u6CD5\u89E3\u6790";
  } else if (!inRange) {
    status = "incompatible";
    reason = `\u5F53\u524D\u7248\u672C ${version} \u4E0D\u5728 registry \u517C\u5BB9\u8303\u56F4 ${entry.versionRange} \u5185`;
  } else if (!entry.dshBundleValid) {
    status = "incompatible";
    reason = `\u7248\u672C\u5728\u8303\u56F4 ${entry.versionRange} \u5185\uFF0C\u4F46 registry \u6807\u8BB0 dsh.bundle \u65E0\u6548`;
  } else if (!entry.hasDshDependency) {
    status = "incompatible";
    reason = `\u7248\u672C\u5728\u8303\u56F4 ${entry.versionRange} \u5185\uFF0C\u4F46 registry \u6807\u8BB0\u7F3A\u5C11 DSH \u76F8\u5173\u4F9D\u8D56`;
  } else {
    status = "compatible";
    reason = `\u5F53\u524D\u7248\u672C ${version} \u5728 registry \u517C\u5BB9\u8303\u56F4 ${entry.versionRange} \u5185`;
  }
  return {
    packageName: plugin.packageName,
    version,
    status,
    reason,
    range: entry?.versionRange ?? null,
    lastVerifiedAt: entry?.lastVerifiedAt ?? null,
    updateAvailable: Boolean(entry && version && range && inRange === false),
    dshBundleValid: facts.bundle ? facts.bundle.valid : entry?.dshBundleValid ?? null,
    hasDshDependency: facts.dependencies ? facts.dependencies.found : entry?.hasDshDependency ?? null,
    source: plugin.manifest ? "manifest" : "name-only"
  };
}
async function buildHealthView(ctx, registry) {
  const snapshot = registry.snapshot();
  const profile = await loadProfile(ctx);
  const plugins = profile.plugins.map(
    (plugin) => pluginHealth(plugin, registry.findEntry(plugin.packageName, plugin.version ?? void 0))
  );
  return {
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    plugin: { name: PLUGIN_NAME, version: PLUGIN_VERSION },
    registry: {
      configured: snapshot.configured,
      state: registryState(snapshot),
      sources: snapshot.sources,
      entryCount: snapshot.entryCount,
      updatedAt: snapshot.updatedAt,
      refreshing: snapshot.refreshing
    },
    profile: {
      name: profile.name,
      dir: profile.dir,
      source: profile.source,
      error: profile.error
    },
    plugins,
    empty: {
      plugins: plugins.length === 0,
      registry: snapshot.entryCount === 0
    }
  };
}

// src/registry.ts
var import_semver3 = __toESM(require_semver2(), 1);
function isRecord2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function parseEntry(raw) {
  if (!isRecord2(raw)) return null;
  const packageName = typeof raw.packageName === "string" ? raw.packageName.trim() : "";
  const versionRange = typeof raw.versionRange === "string" ? raw.versionRange.trim() : "";
  const dshBundleValid = raw.dshBundleValid;
  const hasDshDependency = raw.hasDshDependency;
  const lastVerifiedAt = typeof raw.lastVerifiedAt === "string" ? raw.lastVerifiedAt.trim() : "";
  if (!packageName || !versionRange) return null;
  if (typeof dshBundleValid !== "boolean" || typeof hasDshDependency !== "boolean") return null;
  if (!import_semver3.default.validRange(versionRange)) return null;
  const verifiedTime = Date.parse(lastVerifiedAt);
  if (Number.isNaN(verifiedTime)) return null;
  const fingerprint = typeof raw.signatureFingerprint === "string" && raw.signatureFingerprint.trim() ? raw.signatureFingerprint.trim() : void 0;
  return {
    packageName,
    versionRange,
    dshBundleValid,
    hasDshDependency,
    ...fingerprint ? { signatureFingerprint: fingerprint } : {},
    lastVerifiedAt: new Date(verifiedTime).toISOString()
  };
}
function parsePayload(payload) {
  let list;
  if (Array.isArray(payload)) {
    list = payload;
  } else if (isRecord2(payload)) {
    list = payload.entries ?? payload.packages ?? payload.plugins;
  }
  if (!Array.isArray(list)) {
    throw new Error("registry JSON \u5FC5\u987B\u662F\u6761\u76EE\u6570\u7EC4\uFF0C\u6216\u5305\u542B entries/packages/plugins \u6570\u7EC4");
  }
  const entries = [];
  let invalid = 0;
  for (const raw of list) {
    const entry = parseEntry(raw);
    if (entry) entries.push(entry);
    else invalid += 1;
  }
  return { entries, invalid };
}
var RegistryStore = class {
  constructor(config) {
    this.config = config;
    this.urls = [...config.registryUrls];
  }
  urls;
  entries = [];
  sources = [];
  updatedAt = null;
  inflight = null;
  timer = null;
  disposed = false;
  start() {
    if (this.urls.length === 0) return;
    this.disposed = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    void this.refresh();
    this.timer = setInterval(() => {
      void this.refresh();
    }, this.config.refreshIntervalMs);
    this.timer.unref?.();
  }
  dispose() {
    this.disposed = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
  refresh() {
    if (this.inflight) return this.inflight;
    const run = this.doRefresh();
    this.inflight = run;
    void run.then(
      () => {
        if (this.inflight === run) this.inflight = null;
      },
      () => {
        if (this.inflight === run) this.inflight = null;
      }
    );
    return run;
  }
  async doRefresh() {
    const results = await Promise.all(
      this.urls.map(async (url) => {
        const fetchedAt = (/* @__PURE__ */ new Date()).toISOString();
        try {
          const payload = await fetchJson(url, this.config.fetchTimeoutMs);
          const { entries, invalid } = parsePayload(payload);
          const warning = invalid > 0 ? `\u5DF2\u8DF3\u8FC7 ${invalid} \u6761\u683C\u5F0F\u65E0\u6548\u7684 registry \u6761\u76EE` : null;
          return {
            entries,
            status: {
              url,
              ok: true,
              fetchedAt,
              entryCount: entries.length,
              error: null,
              warning
            }
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          console.warn(
            `[dsh-plugin-guardian-pro] registry \u62C9\u53D6\u5931\u8D25\uFF0C\u5DF2\u964D\u7EA7\u4E3A\u7A7A\u6765\u6E90: ${url} \u2014 ${message}`
          );
          return {
            entries: [],
            status: {
              url,
              ok: false,
              fetchedAt,
              entryCount: 0,
              error: message,
              warning: null
            }
          };
        }
      })
    );
    if (this.disposed) return;
    this.entries = results.flatMap((result) => result.entries);
    this.sources = results.map((result) => result.status);
    this.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  }
  snapshot() {
    return {
      configured: this.urls.length > 0,
      sources: this.sources.map((source) => ({ ...source })),
      entryCount: this.entries.length,
      updatedAt: this.updatedAt,
      refreshing: this.inflight !== null
    };
  }
  /**
   * Choose the most recently verified entry. When a version is supplied, a
   * range that actually matches is preferred over a newer unrelated range.
   */
  findEntry(packageName, version) {
    const candidates = this.entries.filter((entry) => entry.packageName === packageName).sort(
      (left, right) => Date.parse(right.lastVerifiedAt) - Date.parse(left.lastVerifiedAt)
    );
    if (candidates.length === 0) return void 0;
    if (version && import_semver3.default.valid(version)) {
      const matching = candidates.find((entry) => {
        const range = import_semver3.default.validRange(entry.versionRange);
        return range ? import_semver3.default.satisfies(version, range, { includePrerelease: true }) : false;
      });
      if (matching) return matching;
    }
    return candidates[0];
  }
  hasEntry(packageName) {
    return this.entries.some((entry) => entry.packageName === packageName);
  }
};

// src/support.ts
import { readFile as readFile2 } from "node:fs/promises";
import path3 from "node:path";
import { fileURLToPath } from "node:url";
var PLUGIN_ROOT = path3.resolve(path3.dirname(fileURLToPath(import.meta.url)), "..");
function isRecord3(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function text(value) {
  return typeof value === "string" ? value : "";
}
function parseLinks(value) {
  if (!Array.isArray(value)) return [];
  const seen = /* @__PURE__ */ new Set();
  const links = [];
  for (const item of value) {
    if (!isRecord3(item)) continue;
    const label = text(item.label).trim();
    const url = text(item.url).trim();
    if (!label || !/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    links.push({ label, url });
  }
  return links;
}
function parseQrCodes(value) {
  if (!Array.isArray(value)) return [];
  const codes = [];
  for (const item of value) {
    if (!isRecord3(item)) continue;
    const label = text(item.label).trim();
    const image = text(item.image).trim();
    if (!label || !image) continue;
    codes.push({ label, image });
  }
  return codes;
}
function parseUsdc(value) {
  const address = text(value).trim();
  return /^0x[0-9a-fA-F]{40}$/.test(address) ? address : "";
}
function emptySupport(source, error) {
  return {
    source,
    pluginName: PLUGIN_NAME,
    alias: "\u63D2\u4EF6\u4F5C\u8005",
    bio: "",
    privacyNote: "",
    fiat: [],
    qrCodes: [],
    usdc: "",
    subscriptions: [],
    configured: false,
    error
  };
}
function parseSponsors(value, source) {
  if (!isRecord3(value)) {
    return {
      matched: false,
      view: emptySupport(source, "sponsors.json \u4E0D\u662F\u5408\u6CD5\u7684 JSON \u5BF9\u8C61\u3002")
    };
  }
  const rawContributors = value.contributors;
  const rawPlugins = value.plugins;
  if (!Array.isArray(rawContributors) || !Array.isArray(rawPlugins)) {
    return {
      matched: false,
      view: emptySupport(source, "sponsors.json \u7F3A\u5C11 contributors \u6216 plugins \u6570\u7EC4\u3002")
    };
  }
  const plugin = rawPlugins.find(
    (item) => isRecord3(item) && text(item.pluginId) === PLUGIN_NAME
  );
  if (!plugin) {
    return {
      matched: false,
      view: emptySupport(
        source,
        `sponsors.json \u4E2D\u6CA1\u6709 pluginId=${PLUGIN_NAME} \u7684\u767B\u8BB0\u6761\u76EE\u3002`
      )
    };
  }
  const contributorId = text(plugin.contributorId).trim();
  const contributor = rawContributors.find(
    (item) => isRecord3(item) && text(item.id) === contributorId
  );
  if (!contributor) {
    return {
      matched: false,
      view: emptySupport(
        source,
        `sponsors.json \u4E2D\u627E\u4E0D\u5230 contributorId=${contributorId || "(\u7A7A)"} \u5BF9\u5E94\u7684\u8D21\u732E\u8005\u3002`
      )
    };
  }
  const tips = isRecord3(contributor.tips) ? contributor.tips : {};
  const fiat = parseLinks(tips.fiat);
  const qrCodes = parseQrCodes(tips.qrCodes);
  const usdc = parseUsdc(tips.usdc);
  const subscriptions = parseLinks([
    ...Array.isArray(tips.subscriptions) ? tips.subscriptions : [],
    ...Array.isArray(contributor.subscriptions) ? contributor.subscriptions : []
  ]);
  return {
    matched: true,
    view: {
      source,
      pluginName: text(plugin.name).trim() || PLUGIN_NAME,
      alias: text(contributor.alias).trim() || "\u63D2\u4EF6\u4F5C\u8005",
      bio: text(contributor.bio).trim(),
      privacyNote: text(value.privacyNote).trim(),
      fiat,
      qrCodes,
      usdc,
      subscriptions,
      configured: Boolean(usdc || fiat.length || qrCodes.length || subscriptions.length),
      error: null
    }
  };
}
function supportCandidates() {
  const candidates = [];
  const override = process.env.DSH_GUARDIAN_SPONSORS?.trim();
  if (override) candidates.push({ file: path3.resolve(override), source: "env" });
  candidates.push({ file: path3.resolve(PLUGIN_ROOT, "..", "sponsors.json"), source: "workspace" });
  candidates.push({ file: path3.resolve(process.cwd(), "sponsors.json"), source: "workspace" });
  candidates.push({ file: path3.join(PLUGIN_ROOT, "sponsors.json"), source: "plugin" });
  const seen = /* @__PURE__ */ new Set();
  return candidates.filter((candidate) => {
    const resolved = path3.resolve(candidate.file);
    if (seen.has(resolved)) return false;
    seen.add(resolved);
    candidate.file = resolved;
    return true;
  });
}
async function readSupportView() {
  let lastError = null;
  let foundFileWithoutEntry = false;
  for (const candidate of supportCandidates()) {
    let rawText;
    try {
      rawText = await readFile2(candidate.file, "utf8");
    } catch (error) {
      const code = error?.code;
      if (code !== "ENOENT") {
        lastError = `\u8BFB\u53D6 ${path3.basename(candidate.file)} \u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`;
      }
      continue;
    }
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (error) {
      lastError = `${path3.basename(candidate.file)} \u4E0D\u662F\u5408\u6CD5 JSON\uFF1A${error instanceof Error ? error.message : String(error)}`;
      continue;
    }
    const result = parseSponsors(parsed, candidate.source);
    if (result.matched) return result.view;
    if (isRecord3(parsed) && Array.isArray(parsed.plugins) && Array.isArray(parsed.contributors)) {
      foundFileWithoutEntry = true;
    }
    lastError = result.view.error;
  }
  if (foundFileWithoutEntry) {
    return emptySupport("none", `sponsors.json \u4E2D\u6CA1\u6709 ${PLUGIN_NAME} \u7684\u6253\u8D4F\u767B\u8BB0\u6761\u76EE\u3002`);
  }
  return emptySupport("none", lastError ?? "\u672A\u627E\u5230\u53EF\u7528\u7684 sponsors.json\u3002");
}

// src/index.ts
var name = PLUGIN_NAME;
var inject = ["tools"];
function withEffect(ctx, execute, label) {
  if (typeof ctx.effect === "function") {
    try {
      ctx.effect(execute, label);
      return;
    } catch (error) {
      console.warn(
        `[dsh-plugin-guardian-pro] ctx.effect \u6CE8\u518C\u5931\u8D25\uFF08${label}\uFF09\uFF0C\u6539\u4E3A\u76F4\u63A5\u6267\u884C: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
  execute();
}
function toDisposer(value) {
  if (typeof value === "function") return value;
  if (value !== null && typeof value === "object") {
    const candidate = value.dispose;
    if (typeof candidate === "function") return () => candidate.call(value);
  }
  return () => void 0;
}
function sendJson(response, status, payload, extraHeaders = {}) {
  if (response.headersSent) return;
  try {
    response.statusCode = status;
    response.setHeader("content-type", "application/json; charset=utf-8");
    response.setHeader("cache-control", "no-store");
    for (const [key, value] of Object.entries(extraHeaders)) {
      response.setHeader(key, value);
    }
    response.end(JSON.stringify(payload));
  } catch (error) {
    console.warn(
      `[dsh-plugin-guardian-pro] \u53D1\u9001\u5065\u5EB7\u9762\u677F\u54CD\u5E94\u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`
    );
    try {
      response.statusCode = 500;
      response.end();
    } catch {
    }
  }
}
function methodNotAllowed(response, allow) {
  sendJson(
    response,
    405,
    { ok: false, error: `Method Not Allowed\uFF08\u5141\u8BB8 ${allow}\uFF09` },
    { allow }
  );
}
function rejectionStatus(rejection) {
  const raw = rejection !== null && typeof rejection === "object" ? rejection.status ?? rejection.rejection : rejection;
  const numeric = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : Number.NaN;
  return Number.isInteger(numeric) && numeric >= 400 && numeric <= 599 ? numeric : 403;
}
function allowRequest(hostCtx, request, response) {
  const connection = getService(
    hostCtx,
    "connection"
  );
  if (!connection || typeof connection.requestRejection !== "function") return true;
  let rejection;
  try {
    rejection = connection.requestRejection(request);
  } catch (error) {
    console.warn(
      `[dsh-plugin-guardian-pro] Host \u8BBF\u95EE\u7B56\u7565\u68C0\u67E5\u5931\u8D25\uFF0C\u5DF2\u62D2\u7EDD\u8BF7\u6C42: ${error instanceof Error ? error.message : String(error)}`
    );
    sendJson(response, 503, { ok: false, error: "Host \u8BBF\u95EE\u7B56\u7565\u6682\u4E0D\u53EF\u7528\u3002" });
    return false;
  }
  if (rejection === void 0) return true;
  sendJson(response, rejectionStatus(rejection), {
    ok: false,
    error: "\u8BF7\u6C42\u88AB Host \u7684\u8BBF\u95EE\u7B56\u7565\u62D2\u7EDD\u3002"
  });
  return false;
}
function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig);
  const registry = new RegistryStore(config);
  let started = false;
  withEffect(
    ctx,
    () => {
      if (!started) {
        started = true;
        registry.start();
      }
      return () => {
        started = false;
        registry.dispose();
      };
    },
    "dsh-plugin-guardian-pro: registry"
  );
  const tools = ctx.tools ?? getService(ctx, "tools");
  if (!tools || typeof tools.register !== "function") {
    console.warn(
      "[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1Atools \u670D\u52A1\u4E0D\u53EF\u7528\uFF0Cplugin_doctor \u5DE5\u5177\u672A\u6CE8\u518C\u3002\u8BF7\u786E\u8BA4 DSH \u7684 tools \u63D2\u4EF6\u5DF2\u542F\u7528\u3002"
    );
  } else {
    const definition = createDoctorTool(ctx, registry, config);
    withEffect(
      ctx,
      () => {
        try {
          const disposer = tools.register(definition);
          return toDisposer(disposer);
        } catch (error) {
          console.warn(
            `[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1Aplugin_doctor \u6CE8\u518C\u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`
          );
          return () => void 0;
        }
      },
      "dsh-plugin-guardian-pro: plugin_doctor"
    );
  }
  const registerRoutes = (hostCtx) => {
    const webServer = getService(hostCtx, "webServer");
    if (!webServer || typeof webServer.register !== "function") {
      console.warn(
        "[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1AwebServer \u670D\u52A1\u4E0D\u53EF\u7528\uFF0C\u5065\u5EB7\u9762\u677F\u6570\u636E\u8DEF\u7531 /plugin-guardian/state \u4E0E /plugin-guardian/support \u672A\u6CE8\u518C\u3002"
      );
      return;
    }
    const register = (path4, handler) => {
      try {
        return toDisposer(
          webServer.register({
            kind: "exact",
            path: path4,
            handler
          })
        );
      } catch (error) {
        console.warn(
          `[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1A\u8DEF\u7531 ${path4} \u6CE8\u518C\u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`
        );
        return () => void 0;
      }
    };
    const handleState = async (request, response) => {
      if (!allowRequest(hostCtx, request, response)) return;
      if (request.method !== "GET") {
        methodNotAllowed(response, "GET");
        return;
      }
      try {
        const view = await buildHealthView(hostCtx, registry);
        sendJson(response, 200, view);
      } catch (error) {
        sendJson(response, 500, {
          ok: false,
          error: `\u751F\u6210\u5065\u5EB7\u9762\u677F\u6570\u636E\u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`
        });
      }
    };
    const handleRefresh = async (request, response) => {
      if (!allowRequest(hostCtx, request, response)) return;
      if (request.method !== "POST") {
        methodNotAllowed(response, "POST");
        return;
      }
      try {
        await registry.refresh();
        const view = await buildHealthView(hostCtx, registry);
        sendJson(response, 200, view);
      } catch (error) {
        sendJson(response, 500, {
          ok: false,
          error: `\u5237\u65B0 registry \u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`
        });
      }
    };
    const handleSupport = async (request, response) => {
      if (!allowRequest(hostCtx, request, response)) return;
      if (request.method !== "GET") {
        methodNotAllowed(response, "GET");
        return;
      }
      try {
        const view = await readSupportView();
        sendJson(response, 200, view);
      } catch (error) {
        sendJson(response, 500, {
          ok: false,
          error: `\u8BFB\u53D6\u6253\u8D4F\u5165\u53E3\u914D\u7F6E\u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`
        });
      }
    };
    withEffect(
      hostCtx,
      () => {
        const disposeState = register("/plugin-guardian/state", handleState);
        const disposeRefresh = register("/plugin-guardian/state/refresh", handleRefresh);
        const disposeSupport = register("/plugin-guardian/support", handleSupport);
        return () => {
          disposeSupport();
          disposeRefresh();
          disposeState();
        };
      },
      "dsh-plugin-guardian-pro: health routes"
    );
  };
  if (typeof ctx.inject === "function") {
    try {
      ctx.inject(["webServer"], (hostCtx) => {
        registerRoutes(hostCtx);
      });
    } catch (error) {
      console.warn(
        `[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1A\u6CE8\u5165 webServer \u5931\u8D25\uFF0C\u5065\u5EB7\u9762\u677F\u8DEF\u7531\u672A\u6CE8\u518C: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  } else {
    registerRoutes(ctx);
  }
}
export {
  apply,
  inject,
  name
};
