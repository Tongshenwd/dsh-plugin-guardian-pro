window.__ModuleLoader__.load({
  id: 'dsh-plugin-guardian-pro',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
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
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);
var React = __toESM(require("react"), 1);

// node_modules/dsh-tip-jar/lib/embed.js
var import_react = require("react");
function formatUsdc(amountUsdc) {
  return "$" + (Math.round(amountUsdc * 100) / 100).toFixed(2);
}
function formatTipStats(entry) {
  if (!entry || typeof entry !== "object") return "";
  const amount = Number(entry.amountUsdc) || 0;
  const count = Number(entry.count) || 0;
  const supporters = Number(entry.supporters) || 0;
  const parts = [formatUsdc(amount)];
  if (count > 0) parts.push(count + " \u7B14");
  if (supporters > 0) parts.push(supporters + " \u4F4D\u652F\u6301\u8005");
  return parts.join(" \xB7 ");
}
var TipJarApiError = class extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
};
var TipJarApi = class {
  /** @param {() => object|undefined} getNamespace live namespace getter */
  constructor(getNamespace) {
    this.getNamespace = getNamespace;
  }
  async call(method, args) {
    const namespace = this.getNamespace();
    const fn = namespace && namespace[method];
    if (typeof fn !== "function") {
      throw new TipJarApiError("not-mounted", 'tipJar Remote method "' + method + '" is not mounted');
    }
    const rpc = await fn(args);
    if (!rpc.ok) {
      throw new TipJarApiError("rpc-failed", rpc.error && rpc.error.message || "remote call failed");
    }
    const business = rpc.value;
    if (!business.ok) {
      throw new TipJarApiError("rpc-failed", business.error && business.error.message || "remote call failed");
    }
    return business.value;
  }
  async listSponsors() {
    const result = await this.call("listSponsors", {});
    if (result.ok) return result.data;
    throw new TipJarApiError("registry-invalid", result.errors && result.errors.length ? result.errors.join("; ") : "registry load failed");
  }
  tipStats() {
    return this.call("tipStats", {});
  }
  saveTipStats(stats) {
    return this.call("saveTipStats", { stats });
  }
  /** 宿主本地生成二维码（data URL），避免请求第三方 CDN。 */
  qrPng(text) {
    return this.call("qrPng", { text });
  }
};
function createTipJarApi(ctx) {
  return new TipJarApi(() => {
    const remote = ctx.remote;
    if (!remote || !remote.namespaces) return void 0;
    const ns = remote.namespaces.get("tipJar");
    return ns ? ns.service : void 0;
  });
}
function resolveChannels(contributor) {
  const c = contributor || {};
  const tips = c.tips || {};
  const usdc = typeof tips.usdc === "string" && tips.usdc.length > 0 ? tips.usdc : "";
  const fiat = Array.isArray(tips.fiat) ? tips.fiat.filter(function(f) {
    return f && typeof f.url === "string" && f.url.length > 0 && typeof f.label === "string";
  }) : [];
  const qrCodes = Array.isArray(tips.qrCodes) ? tips.qrCodes.filter(function(q) {
    return q && typeof q.image === "string" && q.image.length > 0 && typeof q.label === "string";
  }) : [];
  const subscriptions = [];
  const seenSub = /* @__PURE__ */ new Set();
  for (const list of [tips.subscriptions, c.subscriptions]) {
    if (!Array.isArray(list)) continue;
    for (const s of list) {
      if (!s || typeof s.url !== "string" || s.url.length === 0 || typeof s.label !== "string") continue;
      if (seenSub.has(s.url)) continue;
      seenSub.add(s.url);
      subscriptions.push(s);
    }
  }
  return {
    usdc,
    fiat,
    qrCodes,
    subscriptions,
    hasAny: Boolean(usdc || fiat.length || qrCodes.length || subscriptions.length)
  };
}
function resolveEmbed(sponsors, pluginId, stats) {
  if (!sponsors || !Array.isArray(sponsors.plugins)) return { status: "loading" };
  const plugin = sponsors.plugins.filter(function(p) {
    return p.pluginId === pluginId;
  })[0];
  if (!plugin) return { status: "unregistered" };
  const contributor = (sponsors.contributors || []).filter(function(x) {
    return x.id === plugin.contributorId;
  })[0];
  if (!contributor) return { status: "no-contributor" };
  const stat = stats && stats.byContributorId && stats.byContributorId[contributor.id] ? stats.byContributorId[contributor.id] : null;
  return { status: "ok", plugin, contributor, stat };
}
var EMBED_STYLE_ID = "dsh-tip-jar-embed-css";
var EMBED_CSS = [
  ".sps-toolcard{border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.35));border-radius:10px;background:var(--dsw-alias-bg-layer-1,rgba(128,128,128,.06));padding:10px 12px;font-size:12.5px;line-height:1.6;color:var(--dsw-alias-label-primary,inherit)}",
  ".sps-tool-head{font-weight:600;margin-bottom:6px}",
  ".sps-tool-support{font-size:12px;color:var(--dsw-alias-label-secondary,inherit);border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.3));padding-top:6px}",
  ".sps-tool-support b{color:var(--dsw-alias-state-warn-primary,#d08700)}",
  ".sps-tip-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}",
  ".sps-tip-alias{font-weight:600;color:var(--dsw-alias-label-primary,inherit)}",
  ".sps-tip-amount{color:var(--dsw-alias-state-success-primary,#22a06b);font-weight:600;font-variant-numeric:tabular-nums}",
  ".sps-badge-vol{font-size:10px;color:var(--dsw-alias-state-success-primary,#22a06b);border:1px solid var(--dsw-alias-state-success-primary,#22a06b);border-radius:10px;padding:0 6px}",
  ".sps-badge-pw{font-size:10px;color:var(--dsw-alias-state-error-primary,#c94a4a);border:1px solid var(--dsw-alias-state-error-primary,#c94a4a);border-radius:10px;padding:0 6px}",
  ".sps-badge-un{font-size:10px;color:var(--dsw-alias-label-secondary,inherit);border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.35));border-radius:10px;padding:0 6px}",
  ".sps-btn{background:none;border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.35));border-radius:5px;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer;font-size:11px;padding:2px 8px;display:inline-flex;align-items:center;justify-content:center}",
  ".sps-btn:hover{color:var(--dsw-alias-label-primary,inherit);border-color:var(--dsw-alias-brand-primary,#4d6bfe)}",
  ".sps-qr{width:120px;height:120px;border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.35));border-radius:6px;object-fit:contain}",
  ".sps-qr-row{display:flex;align-items:center;gap:10px}",
  ".sps-links{display:flex;flex-wrap:wrap;gap:5px;align-items:center}",
  ".sps-links-block{margin-top:8px;padding-top:8px;border-top:1px dashed var(--dsw-alias-border-l1,rgba(128,128,128,.35));display:flex;flex-direction:column;gap:4px}.sps-link{font-size:11px;color:var(--dsw-alias-brand-primary,#4d6bfe);text-decoration:none}",
  ".sps-link:hover{text-decoration:underline}",
  ".sps-label{font-size:10px;color:var(--dsw-alias-label-secondary,inherit);text-transform:uppercase;letter-spacing:.04em}",
  ".sps-pay-meta{display:flex;flex-direction:column;gap:2px}",
  ".sps-pay-name{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary,inherit)}",
  ".sps-qrcode-note{font-size:9px;color:var(--dsw-alias-label-secondary,inherit);line-height:1.3;margin-top:1px}"
].join("");
function ensureEmbedStyles(doc) {
  const d = doc ?? (typeof document === "undefined" ? null : document);
  if (!d || !d.head || typeof d.createElement !== "function") return false;
  if (typeof d.getElementById === "function" && d.getElementById(EMBED_STYLE_ID)) return false;
  const el = d.createElement("style");
  el.id = EMBED_STYLE_ID;
  el.textContent = EMBED_CSS;
  d.head.appendChild(el);
  return true;
}
function TipJarEmbed(props) {
  const api = createTipJarApi(props.ctx);
  const pluginId = props.pluginId;
  const [data, setData] = (0, import_react.useState)(null);
  const [tipState, setTipState] = (0, import_react.useState)({ stats: null });
  const [copied, setCopied] = (0, import_react.useState)(false);
  const [qrUrl, setQrUrl] = (0, import_react.useState)(null);
  const [loadError, setLoadError] = (0, import_react.useState)(null);
  const h = import_react.createElement;
  (0, import_react.useEffect)(function() {
    ensureEmbedStyles();
    let alive = true;
    api.listSponsors().then(function(d) {
      if (alive && d) setData(d);
    }).catch(function(e) {
      if (!alive) return;
      const msg = e && e.message ? e.message : String(e);
      console.warn("[dsh-tip-jar] embed: listSponsors \u5931\u8D25\uFF08\u6253\u8D4F\u6761\u65E0\u6CD5\u663E\u793A\uFF09:", msg);
      setLoadError(msg);
    });
    api.tipStats().then(function(r) {
      if (alive && r) setTipState({ stats: r.stats });
    }).catch(function(e) {
      if (alive) console.warn("[dsh-tip-jar] embed: tipStats \u5931\u8D25\uFF08\u94FE\u4E0A\u7EDF\u8BA1\u6682\u7F3A\uFF09:", e && e.message ? e.message : e);
    });
    return function() {
      alive = false;
    };
  }, [api, pluginId]);
  (0, import_react.useEffect)(function() {
    let alive = true;
    const r = resolveEmbed(data, pluginId, null);
    const addr2 = r.status === "ok" && r.contributor && r.contributor.tips && typeof r.contributor.tips.usdc === "string" ? r.contributor.tips.usdc : "";
    if (!addr2) {
      setQrUrl(null);
      return function() {
        alive = false;
      };
    }
    api.qrPng(addr2).then(function(v) {
      if (alive && v && typeof v.dataUrl === "string") setQrUrl(v.dataUrl);
    }).catch(function() {
      if (alive) setQrUrl(null);
    });
    return function() {
      alive = false;
    };
  }, [api, data, pluginId]);
  const resolved = resolveEmbed(data, pluginId, tipState.stats);
  if (resolved.status === "loading") return h("div", { className: "sps-toolcard" }, loadError ? "\u{1F91D} \u652F\u6301\u4F5C\u8005\uFF08\u52A0\u8F7D\u5931\u8D25\uFF1A" + loadError + "\uFF09" : "\u{1F91D} \u652F\u6301\u4F5C\u8005\uFF08\u52A0\u8F7D\u4E2D\u2026\uFF09");
  if (resolved.status === "unregistered") return h("div", { className: "sps-toolcard sps-tip-line" }, "\u8BE5\u63D2\u4EF6\u672A\u5728\u8D5E\u52A9\u6CE8\u518C\u8868\u767B\u8BB0\uFF08sponsors.json\uFF09");
  if (resolved.status === "no-contributor") return h("div", { className: "sps-toolcard sps-tip-line" }, "\u8D21\u732E\u8005\u672A\u767B\u8BB0");
  const c = resolved.contributor;
  const plugin = resolved.plugin;
  const stat = resolved.stat;
  const eth = c.ethics || {};
  const ethicsBadge = eth.paidWall === true ? h("span", { className: "sps-badge-pw" }, "\u{1F534} \u4ED8\u8D39\u5899") : eth.voluntary === true ? h("span", { className: "sps-badge-vol" }, "\u{1F7E2} \u81EA\u613F\u6253\u8D4F") : h("span", { className: "sps-badge-un" }, "\u26AA \u672A\u786E\u8BA4");
  const channels = resolveChannels(c);
  const addr = channels.usdc;
  const copyBtn = addr ? h("button", {
    className: "sps-btn",
    title: copied ? "\u5DF2\u590D\u5236 \u2713" : "\u590D\u5236\u5730\u5740",
    onClick: function() {
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(addr).catch(function() {
          });
        }
      } catch (e) {
      }
      setCopied(true);
      setTimeout(function() {
        setCopied(false);
      }, 1500);
    }
  }, copied ? "\u2713 \u5DF2\u590D\u5236" : "\u{1F4CB} \u590D\u5236\u5730\u5740") : null;
  const line = h(
    "div",
    { className: "sps-tool-support" },
    h("span", { className: "sps-tip-alias" }, "\u652F\u6301\u4F5C\u8005 @" + c.alias),
    ethicsBadge,
    copyBtn,
    stat ? h("span", { className: "sps-tip-amount" }, " \xB7 " + formatTipStats(stat)) : null
  );
  const qr = addr && qrUrl ? h(
    "div",
    { style: { display: "flex", justifyContent: "center", paddingTop: 6 } },
    h("img", { className: "sps-qr", src: qrUrl, alt: "USDC \u6536\u6B3E\u4E8C\u7EF4\u7801" })
  ) : null;
  const fiat = channels.fiat.length ? h(
    "div",
    { className: "sps-links" },
    h("span", { className: "sps-label" }, "\u6CD5\u5E01"),
    channels.fiat.map(function(f) {
      return h("a", { key: f.url, className: "sps-link", href: f.url, target: "_blank", rel: "noreferrer" }, f.label);
    })
  ) : null;
  const subs = channels.subscriptions.length ? h(
    "div",
    { className: "sps-links" },
    h("span", { className: "sps-label" }, "\u8BA2\u9605"),
    channels.subscriptions.map(function(s) {
      return h("a", { key: s.url, className: "sps-link", href: s.url, target: "_blank", rel: "noreferrer" }, s.label);
    })
  ) : null;
  const payQr = channels.qrCodes.map(function(q) {
    return h(
      "div",
      { key: q.label, className: "sps-qr-row", title: q.label + " \u6536\u6B3E\u7801\uFF08\u5E73\u53F0\u76F4\u4ED8\uFF09" },
      h("img", { className: "sps-qr", src: q.image, alt: q.label + " \u6536\u6B3E\u7801" }),
      h(
        "div",
        { className: "sps-pay-meta" },
        h("div", { className: "sps-pay-name" }, q.label),
        h("div", { className: "sps-qrcode-note" }, "\u626B\u7801\u76F4\u4ED8")
      )
    );
  });
  const none = channels.hasAny ? null : h("div", { className: "sps-tip-line" }, "\u8BE5\u8D21\u732E\u8005\u5C1A\u672A\u767B\u8BB0\u4EFB\u4F55\u6253\u8D4F\u65B9\u5F0F");
  return h(
    "div",
    { className: "sps-toolcard" },
    h("div", { className: "sps-tool-head" }, "\u{1F91D} " + (plugin.name || pluginId)),
    line,
    qr,
    payQr.length ? h("div", null, payQr) : null,
    fiat || subs ? h("div", { className: "sps-links-block" }, fiat, subs) : null,
    none
  );
}

// sponsors.json
var sponsors_default = {
  schemaVersion: 1,
  privacyNote: "\u8D21\u732E\u8005\u4FE1\u606F\u7531\u8D21\u732E\u8005\u81EA\u884C\u58F0\u660E\uFF1B\u6240\u6709\u6253\u8D4F\u5747\u4E3A\u7EAF P2P \u76F4\u8FDE\uFF0C\u63D2\u4EF6\u672C\u8EAB\u4E0D\u4EE3\u6536\u3001\u4E0D\u6258\u7BA1\u3001\u4E0D\u5904\u7406\u4EFB\u4F55\u652F\u4ED8\u3002",
  contributors: [
    {
      id: "dsh-plugin-guardian-pro",
      alias: "DSH Plugin Guardian Pro \u4F5C\u8005",
      verified: false,
      bio: "DSH Plugin Guardian Pro \u7684\u5F00\u6E90\u7EF4\u62A4\u8005\u3002",
      ethics: {
        voluntary: true,
        paidWall: false
      },
      tips: {
        fiat: [
          {
            label: "\u7231\u53D1\u7535",
            url: "https://afdian.com/a/dshguardian"
          }
        ],
        qrCodes: []
      },
      subscriptions: []
    }
  ],
  plugins: [
    {
      pluginId: "dsh-plugin-guardian-pro",
      name: "DSH Plugin Guardian Pro",
      contributorId: "dsh-plugin-guardian-pro",
      sponsors: []
    }
  ]
};

// client/index.tsx
var name = "dsh-plugin-guardian-pro";
var inject = ["slots"];
var PLUGIN_ID = "dsh-plugin-guardian-pro";
var PLUGIN_NAME = "DSH Plugin Guardian Pro";
var TAB_ID = `${PLUGIN_ID}/health`;
var TAB_KIND = "plugin-guardian";
var STATE_PATH = "plugin-guardian/state";
var REFRESH_PATH = "plugin-guardian/state/refresh";
var SUPPORT_PATH = "plugin-guardian/support";
var HEADER_SLOT = "conversation.session.header.utilities";
var SIDEBAR_TAB_SLOT = "sidebar.right.pane.tab";
var SPONSORS = sponsors_default;
function apiUrl(path) {
  const relative = path.replace(/^\/+/, "");
  try {
    if (typeof document !== "undefined" && document.baseURI) {
      return new URL(relative, document.baseURI).pathname;
    }
  } catch {
  }
  return `/${relative}`;
}
var STATE_URL = apiUrl(STATE_PATH);
var REFRESH_URL = apiUrl(REFRESH_PATH);
var SUPPORT_URL = apiUrl(SUPPORT_PATH);
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function toDisposer(value) {
  if (typeof value === "function") return value;
  if (value !== null && typeof value === "object") {
    const candidate = value.dispose;
    if (typeof candidate === "function") return () => candidate.call(value);
  }
  return () => void 0;
}
function applyEffect(ctx, execute, label) {
  if (typeof ctx.effect === "function") {
    try {
      ctx.effect(execute, label);
      return;
    } catch (error) {
      console.warn(
        `[dsh-plugin-guardian-pro] \u5BA2\u6237\u7AEF ctx.effect \u6CE8\u518C\u5931\u8D25\uFF08${label}\uFF09\uFF0C\u6539\u4E3A\u76F4\u63A5\u6267\u884C: ${errorMessage(error)}`
      );
    }
  }
  execute();
}
function isHealthView(value) {
  if (value === null || typeof value !== "object") return false;
  const candidate = value;
  return typeof candidate.generatedAt === "string" && Array.isArray(candidate.plugins) && candidate.registry !== null && typeof candidate.registry === "object" && candidate.profile !== null && typeof candidate.profile === "object";
}
function isSupportView(value) {
  if (value === null || typeof value !== "object") return false;
  const candidate = value;
  return typeof candidate.alias === "string" && Array.isArray(candidate.fiat) && Array.isArray(candidate.qrCodes) && Array.isArray(candidate.subscriptions) && typeof candidate.usdc === "string" && typeof candidate.configured === "boolean" && (candidate.error === null || typeof candidate.error === "string");
}
async function requestJson(url, method, label) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12e3);
  try {
    const response = await fetch(url, {
      method,
      headers: { accept: "application/json" },
      cache: "no-store",
      signal: controller.signal
    });
    const text = await response.text();
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`HTTP ${response.status}\uFF1A\u54CD\u5E94\u4E0D\u662F JSON`);
    }
    if (!response.ok) {
      const message = payload !== null && typeof payload === "object" && typeof payload.error === "string" ? payload.error : `HTTP ${response.status}`;
      throw new Error(message);
    }
    return payload;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`\u8BF7\u6C42${label}\u8D85\u65F6`);
    }
    throw error instanceof Error ? error : new Error(String(error));
  } finally {
    window.clearTimeout(timer);
  }
}
async function requestHealth(url, method) {
  const payload = await requestJson(url, method, "\u5065\u5EB7\u9762\u677F\u6570\u636E");
  if (!isHealthView(payload)) {
    throw new Error("\u5065\u5EB7\u9762\u677F\u63A5\u53E3\u8FD4\u56DE\u4E86\u610F\u5916\u7ED3\u6784");
  }
  return payload;
}
async function requestSupport(url) {
  const payload = await requestJson(url, "GET", "\u6253\u8D4F\u5165\u53E3\u914D\u7F6E");
  if (!isSupportView(payload)) {
    throw new Error("\u6253\u8D4F\u5165\u53E3\u63A5\u53E3\u8FD4\u56DE\u4E86\u610F\u5916\u7ED3\u6784");
  }
  return payload;
}
function formatTime(value) {
  if (!value) return "\u672A\u77E5";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return date.toLocaleString("zh-CN", { hour12: false });
  } catch {
    return value;
  }
}
function textValue(value) {
  return typeof value === "string" ? value : "";
}
function uniqueLinks(value) {
  if (!Array.isArray(value)) return [];
  const links = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of value) {
    if (item === null || typeof item !== "object") continue;
    const label = textValue(item.label);
    const url = textValue(item.url);
    if (!label || !/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    links.push({ label, url });
  }
  return links;
}
function uniqueQrCodes(value) {
  if (!Array.isArray(value)) return [];
  const codes = [];
  for (const item of value) {
    if (item === null || typeof item !== "object") continue;
    const label = textValue(item.label);
    const image = textValue(item.image);
    if (!label || !image) continue;
    codes.push({ label, image });
  }
  return codes;
}
function resolveBundledSupport() {
  const plugins = Array.isArray(SPONSORS.plugins) ? SPONSORS.plugins : [];
  const plugin = plugins.find((item) => item && item.pluginId === PLUGIN_ID);
  const contributors = Array.isArray(SPONSORS.contributors) ? SPONSORS.contributors : [];
  const contributor = plugin ? contributors.find((item) => item && item.id === plugin.contributorId) : void 0;
  const tips = contributor && contributor.tips ? contributor.tips : {};
  const fiat = uniqueLinks(tips.fiat);
  const qrCodes = uniqueQrCodes(tips.qrCodes);
  const usdc = textValue(tips.usdc).trim();
  const subscriptions = uniqueLinks([
    ...Array.isArray(tips.subscriptions) ? tips.subscriptions : [],
    ...Array.isArray(contributor?.subscriptions) ? contributor.subscriptions : []
  ]);
  return {
    source: "plugin",
    pluginName: plugin && textValue(plugin.name) ? textValue(plugin.name) : PLUGIN_NAME,
    alias: contributor && textValue(contributor.alias) ? textValue(contributor.alias) : "\u63D2\u4EF6\u4F5C\u8005",
    bio: contributor ? textValue(contributor.bio) : "",
    privacyNote: textValue(SPONSORS.privacyNote),
    fiat,
    qrCodes,
    usdc,
    subscriptions,
    configured: Boolean(fiat.length || qrCodes.length || usdc || subscriptions.length),
    error: plugin && contributor ? null : "\u5185\u7F6E sponsors.json \u4E2D\u6CA1\u6709\u672C\u63D2\u4EF6\u7684\u767B\u8BB0\u6761\u76EE\u3002"
  };
}
var BUNDLED_SUPPORT = resolveBundledSupport();
var statusTheme = {
  compatible: {
    label: "\u517C\u5BB9",
    color: "#2da44e",
    background: "rgba(46, 160, 67, 0.14)",
    border: "rgba(46, 160, 67, 0.35)"
  },
  incompatible: {
    label: "\u4E0D\u517C\u5BB9",
    color: "#d1242f",
    background: "rgba(209, 36, 47, 0.13)",
    border: "rgba(209, 36, 47, 0.35)"
  },
  unknown: {
    label: "\u672A\u77E5",
    color: "#bf8700",
    background: "rgba(191, 135, 0, 0.14)",
    border: "rgba(191, 135, 0, 0.35)"
  }
};
var ui = {
  root: {
    boxSizing: "border-box",
    width: "100%",
    minWidth: 0,
    padding: "14px 14px 22px",
    display: "flex",
    flexDirection: "column",
    gap: 12,
    color: "inherit",
    fontFamily: "inherit",
    fontSize: 12.5,
    lineHeight: 1.5
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 0
  },
  titleIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#4f8cff",
    background: "rgba(79, 140, 255, 0.13)",
    flex: "0 0 auto"
  },
  title: {
    margin: 0,
    fontSize: 16,
    lineHeight: 1.25,
    fontWeight: 700,
    letterSpacing: 0.1
  },
  button: {
    border: "1px solid rgba(127, 127, 127, 0.35)",
    background: "rgba(127, 127, 127, 0.06)",
    color: "inherit",
    borderRadius: 8,
    padding: "5px 10px",
    fontFamily: "inherit",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap"
  },
  headerButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    border: "1px solid rgba(127, 127, 127, 0.28)",
    background: "transparent",
    color: "inherit",
    borderRadius: 8,
    padding: "4px 9px",
    fontFamily: "inherit",
    fontSize: 12,
    lineHeight: 1.2,
    cursor: "pointer",
    whiteSpace: "nowrap"
  },
  muted: {
    opacity: 0.72,
    fontSize: 11.5,
    lineHeight: 1.45,
    overflowWrap: "anywhere"
  },
  metaLine: {
    opacity: 0.62,
    fontSize: 11,
    lineHeight: 1.45,
    overflowWrap: "anywhere"
  },
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 8
  },
  summaryCard: {
    minWidth: 0,
    border: "1px solid rgba(127, 127, 127, 0.22)",
    borderRadius: 10,
    padding: "8px 9px",
    background: "rgba(127, 127, 127, 0.06)",
    display: "flex",
    flexDirection: "column",
    gap: 1
  },
  summaryNumber: {
    fontSize: 20,
    lineHeight: 1.15,
    fontWeight: 700,
    fontVariantNumeric: "tabular-nums"
  },
  summaryLabel: {
    fontSize: 11,
    opacity: 0.75
  },
  section: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    minWidth: 0
  },
  sectionTitle: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: 0.2,
    opacity: 0.9
  },
  count: {
    fontWeight: 500,
    opacity: 0.6,
    fontVariantNumeric: "tabular-nums"
  },
  card: {
    boxSizing: "border-box",
    minWidth: 0,
    border: "1px solid rgba(127, 127, 127, 0.22)",
    borderRadius: 10,
    padding: "10px 11px",
    background: "rgba(127, 127, 127, 0.06)",
    display: "flex",
    flexDirection: "column",
    gap: 6
  },
  empty: {
    borderStyle: "dashed",
    background: "rgba(127, 127, 127, 0.03)"
  },
  emptyTitle: {
    fontWeight: 700,
    fontSize: 12.5
  },
  emptyText: {
    opacity: 0.75,
    fontSize: 11.5,
    lineHeight: 1.5
  },
  pluginHead: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8
  },
  pluginName: {
    minWidth: 0,
    fontSize: 12.5,
    fontWeight: 700,
    overflowWrap: "anywhere"
  },
  badge: {
    display: "inline-flex",
    alignItems: "center",
    border: "1px solid transparent",
    borderRadius: 999,
    padding: "1px 7px",
    fontSize: 11,
    lineHeight: 1.5,
    fontWeight: 600,
    whiteSpace: "nowrap",
    flex: "0 0 auto"
  },
  updateBadge: {
    marginLeft: 6,
    color: "#4f8cff",
    background: "rgba(79, 140, 255, 0.12)",
    borderColor: "rgba(79, 140, 255, 0.32)"
  },
  reason: {
    fontSize: 11.5,
    lineHeight: 1.45,
    opacity: 0.86,
    overflowWrap: "anywhere"
  },
  kv: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 10,
    fontSize: 11,
    lineHeight: 1.45,
    opacity: 0.8
  },
  kvValue: {
    textAlign: "right",
    minWidth: 0,
    overflowWrap: "anywhere",
    fontVariantNumeric: "tabular-nums"
  },
  code: {
    margin: 0,
    padding: "8px 10px",
    borderRadius: 8,
    background: "rgba(127, 127, 127, 0.1)",
    fontSize: 10.5,
    lineHeight: 1.55,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
  },
  details: {
    marginTop: 2,
    fontSize: 11,
    opacity: 0.85
  },
  sourceRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: 7,
    padding: "5px 0",
    borderTop: "1px solid rgba(127, 127, 127, 0.15)",
    minWidth: 0
  },
  sourceUrl: {
    fontSize: 11,
    lineHeight: 1.4,
    overflowWrap: "anywhere"
  },
  notice: {
    border: "1px solid transparent",
    borderRadius: 9,
    padding: "8px 10px",
    fontSize: 11.5,
    lineHeight: 1.45,
    overflowWrap: "anywhere"
  },
  footer: {
    borderTop: "1px solid rgba(127, 127, 127, 0.16)",
    paddingTop: 10,
    marginTop: 2,
    display: "flex",
    flexDirection: "column",
    gap: 8
  },
  supportTitle: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 12.5,
    fontWeight: 700
  },
  supportBody: {
    fontSize: 11.5,
    lineHeight: 1.55,
    opacity: 0.78
  },
  supportChannelLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: 600,
    opacity: 0.72
  },
  addressRow: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
    minWidth: 0
  },
  addressCode: {
    minWidth: 0,
    padding: "3px 6px",
    borderRadius: 6,
    background: "rgba(127, 127, 127, 0.12)",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    fontSize: 10.5,
    lineHeight: 1.45,
    overflowWrap: "anywhere"
  },
  linkRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 7
  },
  linkButton: {
    display: "inline-flex",
    alignItems: "center",
    border: "1px solid rgba(79, 140, 255, 0.35)",
    background: "rgba(79, 140, 255, 0.08)",
    color: "inherit",
    textDecoration: "none",
    borderRadius: 8,
    padding: "5px 9px",
    fontSize: 11.5,
    lineHeight: 1.35,
    fontWeight: 600,
    wordBreak: "break-word"
  },
  qrGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))",
    gap: 8
  },
  qrCard: {
    border: "1px solid rgba(127, 127, 127, 0.2)",
    borderRadius: 8,
    padding: 7,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 5,
    fontSize: 10.5,
    textAlign: "center"
  },
  qrImage: {
    width: 80,
    height: 80,
    objectFit: "contain",
    borderRadius: 4
  },
  embedWrap: {
    marginTop: 2,
    minWidth: 0
  }
};
function ShieldIcon(props) {
  const size = props.size ?? 18;
  return /* @__PURE__ */ React.createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      "aria-hidden": "true",
      style: { display: "block" }
    },
    /* @__PURE__ */ React.createElement(
      "path",
      {
        d: "M12 3 20 6v6c0 4.5-3.2 7.8-8 10-4.8-2.2-8-5.5-8-10V6l8-3Z",
        stroke: "currentColor",
        strokeWidth: "1.8",
        strokeLinejoin: "round"
      }
    ),
    /* @__PURE__ */ React.createElement(
      "path",
      {
        d: "m8.7 12 2.2 2.2 4.4-4.6",
        stroke: "currentColor",
        strokeWidth: "1.8",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }
    )
  );
}
function Notice(props) {
  const colors = props.tone === "error" ? { border: "rgba(209, 36, 47, 0.35)", background: "rgba(209, 36, 47, 0.09)", color: "#d1242f" } : props.tone === "warn" ? { border: "rgba(191, 135, 0, 0.35)", background: "rgba(191, 135, 0, 0.09)", color: "#bf8700" } : { border: "rgba(79, 140, 255, 0.3)", background: "rgba(79, 140, 255, 0.08)", color: "inherit" };
  return /* @__PURE__ */ React.createElement(
    "div",
    {
      role: props.tone === "error" ? "alert" : "status",
      style: { ...ui.notice, borderColor: colors.border, background: colors.background, color: colors.color }
    },
    props.children
  );
}
function EmptyBlock(props) {
  return /* @__PURE__ */ React.createElement("div", { style: { ...ui.card, ...ui.empty } }, /* @__PURE__ */ React.createElement("div", { style: ui.emptyTitle }, props.title), /* @__PURE__ */ React.createElement("div", { style: ui.emptyText }, props.children));
}
function SourceRow(props) {
  const { source } = props;
  return /* @__PURE__ */ React.createElement("div", { style: ui.sourceRow }, /* @__PURE__ */ React.createElement(
    "span",
    {
      "aria-hidden": "true",
      style: { color: source.ok ? "#2da44e" : "#d1242f", fontWeight: 700, lineHeight: 1.5 }
    },
    source.ok ? "\u2713" : "\u2715"
  ), /* @__PURE__ */ React.createElement("div", { style: { minWidth: 0, flex: 1 } }, /* @__PURE__ */ React.createElement("div", { style: ui.sourceUrl }, source.url), /* @__PURE__ */ React.createElement("div", { style: ui.metaLine }, source.ok ? `${source.entryCount} \u6761\u6709\u6548\u6761\u76EE \xB7 ${formatTime(source.fetchedAt)}` : source.error ?? "\u62C9\u53D6\u5931\u8D25"), source.warning ? /* @__PURE__ */ React.createElement("div", { style: ui.metaLine }, source.warning) : null));
}
function RegistrySection(props) {
  const { view } = props;
  const registry = view.registry;
  if (registry.state === "unconfigured") {
    return /* @__PURE__ */ React.createElement("section", { style: ui.section }, /* @__PURE__ */ React.createElement("div", { style: ui.sectionTitle }, "\u53EF\u4FE1 registry \u7D22\u5F15"), /* @__PURE__ */ React.createElement(EmptyBlock, { title: "\u5C1A\u672A\u914D\u7F6E registry" }, "\u5F53\u524D\u53EA\u8FDB\u884C\u672C\u5730\u7ED3\u6784\u68C0\u67E5\uFF0C\u6240\u6709\u63D2\u4EF6\u7684\u517C\u5BB9\u72B6\u6001\u90FD\u4F1A\u663E\u793A\u4E3A\u201C\u672A\u77E5\u201D\u3002\u5728 profile \u7684 cordis.patch.yml \u4E2D\u4E3A dsh-plugin-guardian-pro \u914D\u7F6E registryUrls \u540E\u91CD\u542F\u5373\u53EF\u542F\u7528\u53EF\u4FE1\u7D22\u5F15\u3002", /* @__PURE__ */ React.createElement("pre", { style: { ...ui.code, marginTop: 7 } }, `- id: dsh-plugin-guardian-pro
  config:
    registryUrls:
      - https://example.com/registry.json`)));
  }
  if (registry.state === "loading") {
    return /* @__PURE__ */ React.createElement("section", { style: ui.section }, /* @__PURE__ */ React.createElement("div", { style: ui.sectionTitle }, "\u53EF\u4FE1 registry \u7D22\u5F15"), /* @__PURE__ */ React.createElement("div", { style: ui.card }, /* @__PURE__ */ React.createElement("strong", null, "\u6B63\u5728\u62C9\u53D6 registry \u7D22\u5F15\u2026"), /* @__PURE__ */ React.createElement("div", { style: ui.muted }, "\u62C9\u53D6\u5931\u8D25\u4F1A\u81EA\u52A8\u964D\u7EA7\u4E3A\u7A7A\u6001\uFF0C\u4E0D\u4F1A\u5F71\u54CD\u63D2\u4EF6\u52A0\u8F7D\u3002")));
  }
  const okCount = registry.sources.filter((source) => source.ok).length;
  const failures = registry.sources.length - okCount;
  return /* @__PURE__ */ React.createElement("section", { style: ui.section }, /* @__PURE__ */ React.createElement("div", { style: ui.sectionTitle }, "\u53EF\u4FE1 registry \u7D22\u5F15", /* @__PURE__ */ React.createElement("span", { style: ui.count }, "\xB7 ", registry.entryCount, " \u4E2A\u6761\u76EE")), /* @__PURE__ */ React.createElement("div", { style: ui.card }, registry.state === "error" ? /* @__PURE__ */ React.createElement(Notice, { tone: "warn" }, "registry \u62C9\u53D6\u5931\u8D25\uFF0C\u5DF2\u964D\u7EA7\u4E3A\u7A7A\u6001\u3002plugin_doctor \u4ECD\u53EF\u5B8C\u6210\u672C\u5730\u7ED3\u6784\u68C0\u67E5\uFF0C\u517C\u5BB9\u8303\u56F4\u68C0\u67E5\u4F1A\u6807\u8BB0\u4E3A\u672A\u68C0\u67E5\u3002") : null, registry.state === "partial" ? /* @__PURE__ */ React.createElement(Notice, { tone: "warn" }, "\u90E8\u5206 registry \u6765\u6E90\u5931\u8D25\uFF08", okCount, "/", registry.sources.length, " \u53EF\u7528\uFF09\uFF0C\u5176\u4F59\u6765\u6E90\u7684\u7D22\u5F15\u4ECD\u7136\u751F\u6548\u3002") : null, registry.state === "empty" ? /* @__PURE__ */ React.createElement(Notice, { tone: "info" }, "registry \u5DF2\u8FD4\u56DE\uFF0C\u4F46\u6CA1\u6709\u89E3\u6790\u51FA\u4EFB\u4F55\u5408\u6CD5\u6761\u76EE\u3002") : null, registry.state === "ready" ? /* @__PURE__ */ React.createElement(Notice, { tone: "info" }, okCount, " \u4E2A\u6765\u6E90\u3001", registry.entryCount, " \u6761\u53EF\u4FE1\u6761\u76EE\u5DF2\u52A0\u8F7D\u3002") : null, failures > 0 && registry.state !== "error" ? /* @__PURE__ */ React.createElement("div", { style: ui.muted }, "\u6709 ", failures, " \u4E2A\u6765\u6E90\u62C9\u53D6\u5931\u8D25\uFF0C\u8BE6\u60C5\u89C1\u4E0B\u65B9\u6765\u6E90\u5217\u8868\u3002") : null, /* @__PURE__ */ React.createElement("div", { style: ui.kv }, /* @__PURE__ */ React.createElement("span", null, "\u6700\u8FD1\u62C9\u53D6"), /* @__PURE__ */ React.createElement("span", { style: ui.kvValue }, formatTime(registry.updatedAt))), registry.sources.length > 0 ? /* @__PURE__ */ React.createElement("details", { style: ui.details }, /* @__PURE__ */ React.createElement("summary", null, "\u67E5\u770B registry \u6765\u6E90\uFF08", registry.sources.length, "\uFF09"), registry.sources.map((source) => /* @__PURE__ */ React.createElement(SourceRow, { key: source.url, source }))) : null));
}
function PluginCard(props) {
  const { plugin } = props;
  const theme = statusTheme[plugin.status];
  return /* @__PURE__ */ React.createElement("div", { style: ui.card }, /* @__PURE__ */ React.createElement("div", { style: ui.pluginHead }, /* @__PURE__ */ React.createElement("div", { style: ui.pluginName, title: plugin.packageName }, plugin.packageName), /* @__PURE__ */ React.createElement(
    "span",
    {
      style: {
        ...ui.badge,
        color: theme.color,
        background: theme.background,
        borderColor: theme.border
      }
    },
    theme.label
  )), /* @__PURE__ */ React.createElement("div", { style: ui.muted }, "\u7248\u672C ", plugin.version ?? "\u672A\u77E5", plugin.updateAvailable ? /* @__PURE__ */ React.createElement("span", { style: { ...ui.badge, ...ui.updateBadge } }, "\u53EF\u80FD\u6709\u66F4\u65B0") : null), /* @__PURE__ */ React.createElement("div", { style: ui.reason }, plugin.reason), /* @__PURE__ */ React.createElement("div", { style: ui.kv }, /* @__PURE__ */ React.createElement("span", null, "\u517C\u5BB9\u8303\u56F4"), /* @__PURE__ */ React.createElement("span", { style: ui.kvValue }, plugin.range ?? "\u672A\u63D0\u4F9B")), /* @__PURE__ */ React.createElement("div", { style: ui.kv }, /* @__PURE__ */ React.createElement("span", null, "\u6700\u8FD1\u6821\u9A8C"), /* @__PURE__ */ React.createElement("span", { style: ui.kvValue }, formatTime(plugin.lastVerifiedAt))), plugin.source === "name-only" ? /* @__PURE__ */ React.createElement("div", { style: ui.metaLine }, "\u672A\u8BFB\u53D6\u5230 package.json\uFF0C\u4EC5\u4F9D\u636E profile \u7684 bundle \u540D\u5355\u5224\u65AD\u3002") : null);
}
function PluginSection(props) {
  const { view } = props;
  const plugins = view.plugins;
  return /* @__PURE__ */ React.createElement("section", { style: ui.section }, /* @__PURE__ */ React.createElement("div", { style: ui.sectionTitle }, "\u5DF2\u52A0\u8F7D\u63D2\u4EF6", /* @__PURE__ */ React.createElement("span", { style: ui.count }, "(", plugins.length, ")")), view.profile.error ? /* @__PURE__ */ React.createElement(Notice, { tone: "warn" }, view.profile.error) : null, plugins.length === 0 ? /* @__PURE__ */ React.createElement(EmptyBlock, { title: "\u6CA1\u6709\u53EF\u5C55\u793A\u7684\u5DF2\u52A0\u8F7D\u63D2\u4EF6" }, view.profile.dir ? "\u5F53\u524D profile \u4E2D\u6CA1\u6709\u5DF2\u542F\u7528\u7684\u7B2C\u4E09\u65B9\u63D2\u4EF6\uFF08DSH \u6838\u5FC3 bundle \u5DF2\u8DF3\u8FC7\uFF09\u3002" : "\u672A\u627E\u5230\u5F53\u524D profile \u76EE\u5F55\uFF0C\u65E0\u6CD5\u5217\u51FA\u5DF2\u52A0\u8F7D\u63D2\u4EF6\u3002\u914D\u7F6E DSH_PROFILE_DIR \u6216\u786E\u8BA4 profile \u5DF2\u6B63\u786E\u542F\u52A8\u3002") : plugins.map((plugin) => /* @__PURE__ */ React.createElement(PluginCard, { key: plugin.packageName, plugin })));
}
function supportSourceLabel(source) {
  switch (source) {
    case "env":
      return "\u73AF\u5883\u53D8\u91CF DSH_GUARDIAN_SPONSORS";
    case "workspace":
      return "\u5DE5\u4F5C\u533A sponsors.json";
    case "plugin":
      return "\u63D2\u4EF6\u5185\u7F6E sponsors.json";
    default:
      return "\u672A\u627E\u5230";
  }
}
function CopyButton(props) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard) {
        throw new Error("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u526A\u8D34\u677F");
      }
      await navigator.clipboard.writeText(props.value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.warn(`[dsh-plugin-guardian-pro] \u590D\u5236\u6253\u8D4F\u5730\u5740\u5931\u8D25: ${errorMessage(error)}`);
    }
  };
  return /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      style: ui.button,
      onClick: () => {
        void copy();
      }
    },
    copied ? "\u5DF2\u590D\u5236" : "\u590D\u5236\u5730\u5740"
  );
}
function StaticChannels(props) {
  const { view } = props;
  return /* @__PURE__ */ React.createElement("div", { style: ui.card }, /* @__PURE__ */ React.createElement("div", { style: ui.supportTitle }, /* @__PURE__ */ React.createElement("span", { "aria-hidden": "true" }, "\u{1F499}"), /* @__PURE__ */ React.createElement("span", null, "\u652F\u6301\u4F5C\u8005")), /* @__PURE__ */ React.createElement("div", { style: ui.supportBody }, view.bio || "\u5982\u679C\u8FD9\u4E2A\u63D2\u4EF6\u5BF9\u4F60\u6709\u5E2E\u52A9\uFF0C\u53EF\u4EE5\u81EA\u613F\u652F\u6301\u4F5C\u8005\u3002"), view.error ? /* @__PURE__ */ React.createElement("div", { style: ui.muted }, "\u914D\u7F6E\u63D0\u793A\uFF1A", view.error) : null, props.reason ? /* @__PURE__ */ React.createElement("div", { style: ui.muted }, props.reason) : null, view.configured ? /* @__PURE__ */ React.createElement(React.Fragment, null, view.usdc ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: ui.supportChannelLabel }, "USDC \u5730\u5740"), /* @__PURE__ */ React.createElement("div", { style: ui.addressRow }, /* @__PURE__ */ React.createElement("code", { style: ui.addressCode }, view.usdc), /* @__PURE__ */ React.createElement(CopyButton, { value: view.usdc }))) : null, view.fiat.length > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: ui.supportChannelLabel }, "\u94FE\u63A5\u6253\u8D4F"), /* @__PURE__ */ React.createElement("div", { style: ui.linkRow }, view.fiat.map((link) => /* @__PURE__ */ React.createElement(
    "a",
    {
      key: link.url,
      href: link.url,
      target: "_blank",
      rel: "noopener noreferrer",
      style: ui.linkButton
    },
    link.label
  )))) : null, view.subscriptions.length > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: ui.supportChannelLabel }, "\u8BA2\u9605\u652F\u6301"), /* @__PURE__ */ React.createElement("div", { style: ui.linkRow }, view.subscriptions.map((link) => /* @__PURE__ */ React.createElement(
    "a",
    {
      key: link.url,
      href: link.url,
      target: "_blank",
      rel: "noopener noreferrer",
      style: ui.linkButton
    },
    link.label
  )))) : null, view.qrCodes.length > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: ui.supportChannelLabel }, "\u6536\u6B3E\u7801"), /* @__PURE__ */ React.createElement("div", { style: ui.qrGrid }, view.qrCodes.map((qr) => {
    const displayable = /^(https?:|data:|\/)/.test(qr.image);
    return /* @__PURE__ */ React.createElement("div", { key: `${qr.label}-${qr.image}`, style: ui.qrCard }, displayable ? /* @__PURE__ */ React.createElement("img", { src: qr.image, alt: `${qr.label} \u6536\u6B3E\u7801`, style: ui.qrImage }) : /* @__PURE__ */ React.createElement("div", { style: ui.metaLine }, qr.image), /* @__PURE__ */ React.createElement("span", null, qr.label));
  }))) : null) : /* @__PURE__ */ React.createElement("div", { style: ui.muted }, "\u4F5C\u8005\u5C1A\u672A\u767B\u8BB0\u4EFB\u4F55\u6253\u8D4F\u65B9\u5F0F\u3002\u53EF\u5728\u5DE5\u4F5C\u533A sponsors.json \u7684 tips.fiat\uFF08\u94FE\u63A5\uFF09\u3001tips.qrCodes\uFF08\u6536\u6B3E\u7801\uFF09\u6216 tips.usdc\uFF08USDC \u5730\u5740\uFF09\u4E2D\u586B\u5199\uFF1B\u4E5F\u53EF\u4EE5\u5B89\u88C5\u5E76\u542F\u7528 dsh-tip-jar \u4F7F\u7528\u7EDF\u4E00\u7684\u6253\u8D4F\u6CE8\u518C\u8868\u3002"), view.privacyNote ? /* @__PURE__ */ React.createElement("div", { style: ui.metaLine }, view.privacyNote) : null, /* @__PURE__ */ React.createElement("div", { style: ui.metaLine }, "\u914D\u7F6E\u6765\u6E90\uFF1A", supportSourceLabel(view.source), "\u3002"), /* @__PURE__ */ React.createElement("div", { style: ui.muted }, "\u63D2\u4EF6\u53EA\u5C55\u793A\u5165\u53E3\uFF0C\u4E0D\u63A5\u6536\u3001\u4E0D\u4EE3\u6536\u3001\u4E0D\u6258\u7BA1\u4EFB\u4F55\u8D44\u91D1\uFF1B\u6253\u8D4F\u7531\u4F60\u4E0E\u4F5C\u8005\u76F4\u63A5\u5B8C\u6210\u3002"));
}
function asRecord(value) {
  return value !== null && typeof value === "object" ? value : null;
}
function hasGuardianSponsorEntry(data) {
  const root = asRecord(data);
  if (!root) return false;
  const plugins = Array.isArray(root.plugins) ? root.plugins : [];
  const contributors = Array.isArray(root.contributors) ? root.contributors : [];
  const plugin = plugins.map((item) => asRecord(item)).find((item) => item !== null && item.pluginId === PLUGIN_ID);
  if (!plugin || typeof plugin.contributorId !== "string" || !plugin.contributorId) {
    return false;
  }
  return contributors.map((item) => asRecord(item)).some((item) => item !== null && item.id === plugin.contributorId);
}
function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("\u6253\u8D4F\u6CE8\u518C\u8868\u67E5\u8BE2\u8D85\u65F6")), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      }
    );
  });
}
function tipJarService(ctx) {
  try {
    const namespaces = ctx.remote && ctx.remote.namespaces;
    if (!namespaces || typeof namespaces.get !== "function") return null;
    const namespace = namespaces.get("tipJar");
    const service = asRecord(namespace && namespace.service);
    if (!service || typeof service.listSponsors !== "function") return null;
    return service;
  } catch {
    return null;
  }
}
async function hasTipJarRuntime(ctx) {
  const service = tipJarService(ctx);
  if (!service) return false;
  try {
    const rpc = asRecord(
      await withTimeout(Promise.resolve(service.listSponsors({})), 5e3)
    );
    if (!rpc || rpc.ok !== true) return false;
    const business = asRecord(rpc.value);
    if (!business || business.ok !== true) return false;
    const result = asRecord(business.value);
    if (!result || result.ok !== true) return false;
    return hasGuardianSponsorEntry(result.data);
  } catch {
    return false;
  }
}
var SupportBoundary = class extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.warn(
      `[dsh-plugin-guardian-pro] TipJarEmbed \u6E32\u67D3\u5931\u8D25\uFF0C\u5DF2\u964D\u7EA7\u4E3A\u9759\u6001\u6253\u8D4F\u5165\u53E3: ${errorMessage(error)}`
    );
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
};
function SupportSection(props) {
  const [support, setSupport] = React.useState(() => BUNDLED_SUPPORT);
  const [supportNote, setSupportNote] = React.useState(null);
  const [tipJarReady, setTipJarReady] = React.useState(false);
  const [tipJarChecked, setTipJarChecked] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const next = await requestSupport(SUPPORT_URL);
        if (!alive) return;
        setSupport(next);
        setSupportNote(next.error);
      } catch (error) {
        if (!alive) return;
        setSupportNote(
          `\u65E0\u6CD5\u4ECE Host \u8BFB\u53D6\u5DE5\u4F5C\u533A sponsors.json\uFF0C\u5F53\u524D\u663E\u793A\u6784\u5EFA\u65F6\u5185\u7F6E\u5FEB\u7167\uFF1A${errorMessage(error)}`
        );
      }
    };
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 3e4);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);
  React.useEffect(() => {
    let alive = true;
    let timer = null;
    const check = async () => {
      const ready = await hasTipJarRuntime(props.clientCtx);
      if (!alive) return;
      setTipJarReady(ready);
      setTipJarChecked(true);
      if (ready && timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    void check();
    timer = window.setInterval(() => {
      void check();
    }, 1e4);
    return () => {
      alive = false;
      if (timer !== null) window.clearInterval(timer);
    };
  }, [props.clientCtx]);
  const fallbackReason = tipJarReady ? "TipJarEmbed \u6E32\u67D3\u5F02\u5E38\uFF0C\u5DF2\u5207\u6362\u4E3A\u9759\u6001\u5165\u53E3\u3002" : tipJarChecked ? "\u672A\u68C0\u6D4B\u5230\u5DF2\u5B89\u88C5\u4E14\u5B8C\u6210\u6253\u8D4F\u767B\u8BB0\u7684 dsh-tip-jar\uFF0C\u5F53\u524D\u663E\u793A\u63D2\u4EF6\u81EA\u5DF1\u7684\u9759\u6001\u5165\u53E3\u3002" : "\u6B63\u5728\u68C0\u6D4B dsh-tip-jar \u8FD0\u884C\u65F6\uFF0C\u5F53\u524D\u5148\u663E\u793A\u63D2\u4EF6\u81EA\u5DF1\u7684\u9759\u6001\u5165\u53E3\u3002";
  const reason = [fallbackReason, supportNote].filter(Boolean).join(" ");
  const staticChannels = /* @__PURE__ */ React.createElement(StaticChannels, { view: support, reason });
  return /* @__PURE__ */ React.createElement("div", { style: ui.footer }, tipJarReady ? /* @__PURE__ */ React.createElement(SupportBoundary, { fallback: staticChannels }, /* @__PURE__ */ React.createElement("div", { style: ui.embedWrap }, /* @__PURE__ */ React.createElement(TipJarEmbed, { ctx: props.clientCtx, pluginId: PLUGIN_ID }))) : staticChannels, /* @__PURE__ */ React.createElement("div", { style: ui.metaLine }, PLUGIN_NAME, " \xB7 \u6253\u8D4F\u5B8C\u5168\u81EA\u613F\uFF0C\u91D1\u989D\u4E0E\u652F\u4ED8\u65B9\u5F0F\u7531\u4F60\u4E0E\u4F5C\u8005\u76F4\u63A5\u5B8C\u6210\uFF1B\u672C\u63D2\u4EF6\u4E0D\u53C2\u4E0E\u8D44\u91D1\u6D41\u8F6C\u3002"));
}
function HealthPanel(props) {
  const [view, setView] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [notice, setNotice] = React.useState(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [nonce, setNonce] = React.useState(0);
  React.useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const next = await requestHealth(STATE_URL, "GET");
        if (!alive) return;
        setView(next);
        setError(null);
      } catch (caught) {
        if (!alive) return;
        setError(errorMessage(caught));
      }
    };
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 15e3);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [nonce]);
  const refresh = async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      const next = await requestHealth(REFRESH_URL, "POST");
      setView(next);
      setError(null);
    } catch (primary) {
      try {
        const next = await requestHealth(STATE_URL, "GET");
        setView(next);
        setError(null);
        setNotice(`\u5F3A\u5236\u5237\u65B0\u672A\u6210\u529F\uFF0C\u5DF2\u91CD\u65B0\u8BFB\u53D6\u5F53\u524D\u7F13\u5B58\uFF1A${errorMessage(primary)}`);
      } catch (secondary) {
        setError(`\u5237\u65B0\u5931\u8D25\uFF1A${errorMessage(primary)}\uFF1B\u91CD\u65B0\u8BFB\u53D6\u4E5F\u5931\u8D25\uFF1A${errorMessage(secondary)}`);
      }
    } finally {
      setRefreshing(false);
    }
  };
  const compatible = view ? view.plugins.filter((plugin) => plugin.status === "compatible").length : 0;
  const incompatible = view ? view.plugins.filter((plugin) => plugin.status === "incompatible").length : 0;
  const unknown = view ? view.plugins.filter((plugin) => plugin.status === "unknown").length : 0;
  return /* @__PURE__ */ React.createElement("div", { style: ui.root }, /* @__PURE__ */ React.createElement("div", { style: ui.header }, /* @__PURE__ */ React.createElement("div", { style: ui.titleRow }, /* @__PURE__ */ React.createElement("span", { style: ui.titleIcon }, /* @__PURE__ */ React.createElement(ShieldIcon, { size: 17 })), /* @__PURE__ */ React.createElement("h2", { style: ui.title }, "\u63D2\u4EF6\u5065\u5EB7")), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      style: ui.button,
      onClick: () => {
        void refresh();
      },
      disabled: refreshing || view === null,
      title: "\u91CD\u65B0\u62C9\u53D6 registry \u5E76\u91CD\u8BFB\u5F53\u524D profile\uFF08\u53EA\u8BFB\uFF0C\u4E0D\u5B89\u88C5\u6216\u4FEE\u6539\u63D2\u4EF6\uFF09"
    },
    refreshing ? "\u5237\u65B0\u4E2D\u2026" : "\u5237\u65B0"
  )), /* @__PURE__ */ React.createElement("div", { style: ui.muted }, PLUGIN_NAME, " v", view ? view.plugin.version : "0.1.0", view ? ` \xB7 \u751F\u6210\u4E8E ${formatTime(view.generatedAt)}` : ""), view ? /* @__PURE__ */ React.createElement("div", { style: ui.metaLine, title: view.profile.dir ?? void 0 }, "\u5F53\u524D profile\uFF1A", view.profile.name ?? "\u672A\u77E5", view.profile.source === "ctx" ? "\uFF08\u6765\u81EA profileContext\uFF09" : view.profile.source === "env" ? "\uFF08\u6765\u81EA\u73AF\u5883\u53D8\u91CF\uFF09" : view.profile.source === "fallback" ? "\uFF08\u964D\u7EA7\u8BC6\u522B\u4E3A\u9ED8\u8BA4 desktop profile\uFF09" : "\uFF08\u672A\u627E\u5230\uFF09") : null, error ? /* @__PURE__ */ React.createElement(Notice, { tone: "error" }, "\u65E0\u6CD5\u8BFB\u53D6\u5065\u5EB7\u9762\u677F\u6570\u636E\uFF1A", error, view ? "\uFF08\u4E0B\u65B9\u5C55\u793A\u7684\u662F\u4E0A\u4E00\u6B21\u6210\u529F\u8BFB\u53D6\u7684\u6570\u636E\uFF09" : "", !view ? /* @__PURE__ */ React.createElement("div", { style: { marginTop: 6 } }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      style: ui.button,
      onClick: () => setNonce((value) => value + 1)
    },
    "\u91CD\u8BD5"
  )) : null) : null, notice ? /* @__PURE__ */ React.createElement(Notice, { tone: "info" }, notice) : null, view === null ? error ? null : /* @__PURE__ */ React.createElement("div", { style: ui.card }, /* @__PURE__ */ React.createElement("strong", null, "\u6B63\u5728\u8BFB\u53D6\u5065\u5EB7\u6570\u636E\u2026"), /* @__PURE__ */ React.createElement("div", { style: ui.muted }, "\u4ECE\u5F53\u524D profile \u548C\u63D2\u4EF6\u5185\u7F6E\u7684\u5185\u5B58 registry \u7D22\u5F15\u8BFB\u53D6\u3002")) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: ui.summaryGrid }, /* @__PURE__ */ React.createElement("div", { style: ui.summaryCard }, /* @__PURE__ */ React.createElement("span", { style: { ...ui.summaryNumber, color: statusTheme.compatible.color } }, compatible), /* @__PURE__ */ React.createElement("span", { style: ui.summaryLabel }, "\u517C\u5BB9")), /* @__PURE__ */ React.createElement("div", { style: ui.summaryCard }, /* @__PURE__ */ React.createElement("span", { style: { ...ui.summaryNumber, color: statusTheme.incompatible.color } }, incompatible), /* @__PURE__ */ React.createElement("span", { style: ui.summaryLabel }, "\u4E0D\u517C\u5BB9")), /* @__PURE__ */ React.createElement("div", { style: ui.summaryCard }, /* @__PURE__ */ React.createElement("span", { style: { ...ui.summaryNumber, color: statusTheme.unknown.color } }, unknown), /* @__PURE__ */ React.createElement("span", { style: ui.summaryLabel }, "\u672A\u77E5"))), /* @__PURE__ */ React.createElement(RegistrySection, { view }), /* @__PURE__ */ React.createElement(PluginSection, { view })), /* @__PURE__ */ React.createElement(SupportSection, { clientCtx: props.clientCtx }));
}
function HeartIcon(props) {
  const size = props.size ?? 18;
  return /* @__PURE__ */ React.createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      "aria-hidden": "true",
      style: { display: "block" }
    },
    /* @__PURE__ */ React.createElement(
      "path",
      {
        d: "M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z",
        stroke: "currentColor",
        strokeWidth: "1.8",
        strokeLinejoin: "round"
      }
    )
  );
}
function openHealthTab(clientCtx, what) {
  try {
    const sidebar = clientCtx.get ? clientCtx.get("sidebarRight") : void 0;
    if (sidebar && typeof sidebar.openTab === "function") {
      sidebar.openTab(TAB_KIND);
      return;
    }
  } catch (error) {
    console.warn(`[dsh-plugin-guardian-pro] \u6253\u5F00${what}\u5165\u53E3\u5931\u8D25: ${errorMessage(error)}`);
    return;
  }
  console.warn(
    `[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1AsidebarRight \u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\uFF0C\u65E0\u6CD5\u6253\u5F00\u4FA7\u8FB9\u680F\u7684${what}\u5165\u53E3\uFF1B\u53EF\u7A0D\u540E\u4ECE\u53F3\u4FA7\u680F\u7684\u201C\u63D2\u4EF6\u5065\u5EB7\u201D\u8FDB\u5165\u3002`
  );
}
function HeaderButton(props) {
  return /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      style: ui.headerButton,
      title: "\u6253\u5F00\u63D2\u4EF6\u5065\u5EB7\u9762\u677F",
      "aria-label": "\u6253\u5F00\u63D2\u4EF6\u5065\u5EB7\u9762\u677F",
      onClick: () => openHealthTab(props.clientCtx, "\u5065\u5EB7\u9762\u677F")
    },
    /* @__PURE__ */ React.createElement(ShieldIcon, { size: 14 }),
    /* @__PURE__ */ React.createElement("span", null, "\u5065\u5EB7")
  );
}
function SupportHeaderButton(props) {
  return /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      style: ui.headerButton,
      title: "\u6253\u5F00\u63D2\u4EF6\u5065\u5EB7\u9762\u677F\u5E76\u67E5\u770B\u6253\u8D4F\u5165\u53E3",
      "aria-label": "\u6253\u5F00\u6253\u8D4F\u5165\u53E3",
      onClick: () => openHealthTab(props.clientCtx, "\u6253\u8D4F")
    },
    /* @__PURE__ */ React.createElement(HeartIcon, { size: 14 }),
    /* @__PURE__ */ React.createElement("span", null, "\u652F\u6301")
  );
}
function registerSidebar(ctx) {
  if (!ctx.slots || typeof ctx.slots.inject !== "function") {
    console.warn("[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1Aslots \u670D\u52A1\u4E0D\u53EF\u7528\uFF0C\u53F3\u4FA7\u680F\u5065\u5EB7\u9762\u677F\u672A\u6CE8\u518C\u3002");
    return () => void 0;
  }
  const slots = ctx.slots;
  try {
    return toDisposer(
      slots.inject(SIDEBAR_TAB_SLOT, () => {
        let disposed = false;
        let poll = null;
        let disposeRegistrations = null;
        let attempts = 0;
        let warned = false;
        const cleanup = () => {
          disposed = true;
          if (poll !== null) {
            window.clearTimeout(poll);
            poll = null;
          }
          if (disposeRegistrations) {
            try {
              disposeRegistrations();
            } catch {
            }
            disposeRegistrations = null;
          }
        };
        const attempt = () => {
          if (disposed) return;
          const tabs = ctx.get ? ctx.get("sidebarRightTabs") : void 0;
          const sidebar = ctx.get ? ctx.get("sidebarRight") : void 0;
          if (!tabs || typeof tabs.register !== "function" || !sidebar || typeof sidebar.openTab !== "function") {
            attempts += 1;
            if (!warned && attempts >= 24) {
              warned = true;
              console.warn(
                "[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1AsidebarRightTabs / sidebarRight \u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\uFF0C\u63D2\u4EF6\u5065\u5EB7\u9762\u677F\u6682\u4E0D\u53EF\u7528\uFF1B\u5C06\u7EE7\u7EED\u9759\u9ED8\u91CD\u8BD5\u3002"
              );
            }
            poll = window.setTimeout(attempt, 250);
            return;
          }
          let disposeTabs;
          let disposeBody;
          try {
            disposeTabs = tabs.register({
              id: TAB_ID,
              kind: TAB_KIND,
              keepMounted: true,
              title: () => "\u63D2\u4EF6\u5065\u5EB7",
              guide: [
                {
                  id: "health",
                  order: 80,
                  title: () => "\u63D2\u4EF6\u5065\u5EB7",
                  description: () => "\u53EF\u4FE1\u63D2\u4EF6\u7D22\u5F15\u3001\u5B89\u88C5\u524D\u8BCA\u65AD\u4E0E\u8FD0\u884C\u65F6\u5065\u5EB7\u9762\u677F",
                  icon: () => React.createElement(ShieldIcon, { size: 20 })
                }
              ]
            });
            disposeBody = slots.register(
              { name: SIDEBAR_TAB_SLOT, key: TAB_ID },
              () => React.createElement(HealthPanel, { clientCtx: ctx })
            );
            const offTabs = toDisposer(disposeTabs);
            const offBody = toDisposer(disposeBody);
            disposeRegistrations = () => {
              try {
                offBody();
              } finally {
                offTabs();
              }
            };
          } catch (error) {
            try {
              toDisposer(disposeTabs)();
            } catch {
            }
            try {
              toDisposer(disposeBody)();
            } catch {
            }
            console.warn(
              `[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1A\u53F3\u4FA7\u680F tab \u6CE8\u518C\u5931\u8D25\uFF0C\u5065\u5EB7\u9762\u677F\u672A\u6CE8\u518C: ${errorMessage(error)}`
            );
            cleanup();
          }
        };
        attempt();
        return cleanup;
      })
    );
  } catch (error) {
    console.warn(
      `[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1Asidebar.right.pane.tab \u5EA7\u4F4D\u6CE8\u5165\u5931\u8D25\uFF0C\u5065\u5EB7\u9762\u677F\u672A\u6CE8\u518C: ${errorMessage(error)}`
    );
    return () => void 0;
  }
}
function registerHeaderButton(ctx) {
  if (!ctx.slots || typeof ctx.slots.inject !== "function") {
    console.warn("[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1Aslots \u670D\u52A1\u4E0D\u53EF\u7528\uFF0C\u4F1A\u8BDD\u6807\u9898\u680F\u5065\u5EB7/\u6253\u8D4F\u5165\u53E3\u672A\u6CE8\u518C\u3002");
    return () => void 0;
  }
  const slots = ctx.slots;
  try {
    return toDisposer(
      slots.inject(HEADER_SLOT, () => {
        const disposers = [];
        try {
          disposers.push(
            toDisposer(
              slots.register(
                {
                  name: HEADER_SLOT,
                  id: TAB_ID,
                  order: 29,
                  label: () => "\u63D2\u4EF6\u5065\u5EB7"
                },
                () => React.createElement(HeaderButton, { clientCtx: ctx })
              )
            )
          );
          disposers.push(
            toDisposer(
              slots.register(
                {
                  name: HEADER_SLOT,
                  id: `${PLUGIN_ID}/support`,
                  order: 30,
                  label: () => "\u652F\u6301\u4F5C\u8005"
                },
                () => React.createElement(SupportHeaderButton, { clientCtx: ctx })
              )
            )
          );
          return () => {
            for (const dispose of [...disposers].reverse()) {
              try {
                dispose();
              } catch {
              }
            }
          };
        } catch (error) {
          for (const dispose of disposers) {
            try {
              dispose();
            } catch {
            }
          }
          throw error;
        }
      })
    );
  } catch (error) {
    console.warn(
      `[dsh-plugin-guardian-pro] \u964D\u7EA7\uFF1Aconversation.session.header.utilities \u5EA7\u4F4D\u6CE8\u5165\u5931\u8D25: ${errorMessage(error)}`
    );
    return () => void 0;
  }
}
function apply(ctx) {
  applyEffect(ctx, () => registerSidebar(ctx), "dsh-plugin-guardian-pro: sidebar health tab");
  applyEffect(ctx, () => registerHeaderButton(ctx), "dsh-plugin-guardian-pro: header health button");
}

    return module.exports;
  },
});
