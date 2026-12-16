"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => EvergreenToolbar
});
module.exports = __toCommonJS(main_exports);
var import_obsidian6 = require("obsidian");
var import_view3 = require("@codemirror/view");

// src/ansicht.ts
var import_view = require("@codemirror/view");
var import_state = require("@codemirror/state");
var import_language = require("@codemirror/language");
var import_obsidian = require("obsidian");

// src/modell.ts
var ALLE_KEYS = ["b", "i", "s", "u", "gr", "c", "bg"];
var GROSS_STIL = "font-size:1.25em";
var PRAEFIX = /^(\s*(?:>\s?)*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[^\]]\][ \t]+)?)?(?:#{1,6}[ \t]+)?)/;
var NAMEN_ZU = /* @__PURE__ */ new Set(["span", "font", "mark", "u", "ins", "b", "strong", "i", "em", "s", "del", "strike"]);
function normFarbe(roh) {
  const v = roh.trim().toLowerCase();
  let m = /^#([0-9a-f]{3,8})$/.exec(v);
  if (m) {
    const h = m[1];
    if (h.length === 3 || h.length === 4) return "#" + h.split("").map((x) => x + x).join("");
    if (h.length === 6 || h.length === 8) return "#" + h;
    return null;
  }
  m = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(v);
  if (m) {
    const hx = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
    let out = "#" + hx(+m[1]) + hx(+m[2]) + hx(+m[3]);
    if (m[4] !== void 0) {
      const al = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      if (al < 1) out += hx(al * 255);
    }
    return out;
  }
  if (/^[a-z]{3,20}$/.test(v) && v !== "inherit" && v !== "initial" && v !== "unset") return v;
  return null;
}
function istGross(wert) {
  const v = wert.trim().toLowerCase();
  let m = /^([\d.]+)px$/.exec(v);
  if (m) return parseFloat(m[1]) >= 17;
  m = /^([\d.]+)r?em$/.exec(v);
  if (m) return parseFloat(m[1]) > 1.05;
  m = /^([\d.]+)%$/.exec(v);
  if (m) return parseFloat(m[1]) > 105;
  m = /^([\d.]+)pt$/.exec(v);
  if (m) return parseFloat(m[1]) >= 13;
  return v === "large" || v === "larger" || v === "x-large" || v === "xx-large";
}
function leseStil(stil, alsMarker) {
  const a = {};
  for (const teil of stil.split(";")) {
    const t2 = teil.trim();
    if (!t2) continue;
    const k = t2.indexOf(":");
    if (k < 0) return null;
    const prop = t2.slice(0, k).trim().toLowerCase();
    const wert = t2.slice(k + 1).trim();
    if (prop.startsWith("--")) continue;
    if (prop === "color") {
      const f = normFarbe(wert);
      if (!f) return null;
      a.c = f;
    } else if (prop === "background" || prop === "background-color") {
      const f = normFarbe(wert);
      if (!f) return null;
      a.bg = f;
    } else if (prop === "font-size") {
      if (istGross(wert)) a.gr = true;
    } else if (prop === "font-weight") {
      if (/^(bold|bolder|[6-9]00)$/.test(wert.toLowerCase())) a.b = true;
    } else if (prop === "font-style") {
      if (wert.toLowerCase() === "italic") a.i = true;
    } else if (prop === "text-decoration" || prop === "text-decoration-line") {
      if (/underline/.test(wert)) a.u = true;
      if (/line-through/.test(wert)) a.s = true;
    } else return null;
  }
  if (alsMarker && a.bg === void 0) a.bg = "";
  return a;
}
function leseEigenesTag(s, i) {
  const m = /^<(\/?)([a-zA-Z]+)((?:\s[^<>]*)?)>/.exec(s.slice(i, i + 300));
  if (!m) return null;
  const name = m[2].toLowerCase();
  if (!NAMEN_ZU.has(name)) return null;
  const rest = m[3].trim();
  if (m[1]) return rest ? null : { len: m[0].length, zu: true, name };
  let a = null;
  if (name === "u" || name === "ins") a = rest ? null : { u: true };
  else if (name === "b" || name === "strong") a = rest ? null : { b: true };
  else if (name === "i" || name === "em") a = rest ? null : { i: true };
  else if (name === "s" || name === "del" || name === "strike") a = rest ? null : { s: true };
  else if (name === "font") {
    const f = /^color\s*=\s*(?:"([^"]*)"|'([^']*)')$/i.exec(rest);
    const farbe = f ? normFarbe(f[1] ?? f[2]) : null;
    a = farbe ? { c: farbe } : null;
  } else {
    if (!rest) a = name === "mark" ? { bg: "" } : null;
    else {
      const st = /^style\s*=\s*(?:"([^"]*)"|'([^']*)')$/i.exec(rest);
      a = st ? leseStil(st[1] ?? st[2], name === "mark") : null;
    }
  }
  return a ? { len: m[0].length, zu: false, name, a } : null;
}
var WS = /\s/;
var PUNKT = /[\p{P}\p{S}]/u;
function klasse(ch) {
  if (ch === void 0 || WS.test(ch)) return "ws";
  return PUNKT.test(ch) ? "punkt" : "sonst";
}
function parse(text) {
  const praefix = PRAEFIX.exec(text)[1];
  const toks = [];
  let fremd = false;
  let gruppe = 0;
  let i = praefix.length;
  const n = text.length;
  const linkEnden = /* @__PURE__ */ new Map();
  const sperre = (von, bis) => {
    toks.push({ art: "sperre", von, bis, gruppe: ++gruppe });
    i = bis;
  };
  while (i < n) {
    const ch = text[i];
    const rest = text.slice(i);
    if (linkEnden.has(i)) {
      sperre(i, linkEnden.get(i));
      continue;
    }
    if (ch === "\\" && i + 1 < n) {
      sperre(i, i + 2);
      continue;
    }
    if (ch === "`") {
      const lauf = /^`+/.exec(rest)[0];
      let j = i + lauf.length;
      let ende = -1;
      while (j < n) {
        const k = text.indexOf("`", j);
        if (k < 0) break;
        const l2 = /^`+/.exec(text.slice(k))[0];
        if (l2.length === lauf.length) {
          ende = k + l2.length;
          break;
        }
        j = k + l2.length;
      }
      if (ende > 0) {
        sperre(i, ende);
        continue;
      }
      toks.push({ art: "text", von: i, bis: i + lauf.length });
      i += lauf.length;
      continue;
    }
    let m;
    if ((m = /^!?\[\[[^\]\n]*\]\]/.exec(rest)) || (m = /^%%.*?%%/.exec(rest)) || (m = /^<!--.*?-->/.exec(rest)) || (m = /^!\[[^\]]*\]\([^)]*\)/.exec(rest)) || (m = /^\[\^[^\]\s]+\]/.exec(rest))) {
      sperre(i, i + m[0].length);
      continue;
    }
    if (ch === "[") {
      m = /^\[((?:[^\[\]\\]|\\.)*)\]\((?:[^()\s]|\([^()\s]*\))*(?:\s+"[^"]*")?\)/.exec(rest);
      if (m) {
        const zu2 = i + 1 + m[1].length;
        linkEnden.set(zu2, i + m[0].length);
        sperre(i, i + 1);
        continue;
      }
    }
    if ((ch === "h" || ch === "H") && (i === 0 || !/[\p{L}\p{N}]/u.test(text[i - 1])) && (m = /^https?:\/\/[^\s<>]+/i.exec(rest))) {
      let len = m[0].length;
      for (const e of linkEnden.keys()) if (e > i && e < i + len) len = e - i;
      sperre(i, i + len);
      continue;
    }
    if (ch === "#" && (i === 0 || WS.test(text[i - 1])) && (m = /^#[\p{L}\p{N}_/-]*[\p{L}_/-][\p{L}\p{N}_/-]*/u.exec(rest))) {
      sperre(i, i + m[0].length);
      continue;
    }
    if (ch === "<") {
      const t2 = leseEigenesTag(text, i);
      if (t2) {
        toks.push({ art: t2.zu ? "zu" : "auf", von: i, bis: i + t2.len, name: t2.name, a: t2.a });
        i += t2.len;
        continue;
      }
      m = /^<\/?[a-zA-Z][^<>\n]*>/.exec(rest);
      if (m) {
        fremd = true;
        sperre(i, i + m[0].length);
        continue;
      }
    }
    if (ch === "*" || ch === "_" || ch === "~" || ch === "=") {
      let len = 1;
      while (i + len < n && text[i + len] === ch) len++;
      if ((ch === "~" || ch === "=") && len !== 2) {
        for (let k = 0; k < len; k++) toks.push({ art: "text", von: i + k, bis: i + k + 1 });
      } else toks.push({ art: "delim", von: i, bis: i + len, ch, n: len, verbraucht: [] });
      i += len;
      continue;
    }
    toks.push({ art: "text", von: i, bis: i + 1 });
    i++;
  }
  const stapel = [];
  for (let t2 = 0; t2 < toks.length; t2++) {
    const tk = toks[t2];
    if (tk.art === "auf") stapel.push(t2);
    else if (tk.art === "zu") {
      let d = stapel.length - 1;
      while (d >= 0 && toks[stapel[d]].name !== tk.name) d--;
      if (d < 0) {
        tk.art = "sperre";
        tk.gruppe = ++gruppe;
        fremd = true;
        continue;
      }
      for (let x = stapel.length - 1; x > d; x--) {
        const o = toks[stapel[x]];
        o.art = "sperre";
        o.gruppe = ++gruppe;
        fremd = true;
      }
      toks[stapel[d]].partner = t2;
      tk.partner = stapel[d];
      stapel.length = d;
    }
  }
  for (const x of stapel) {
    toks[x].art = "sperre";
    toks[x].gruppe = ++gruppe;
    fremd = true;
  }
  const nachbar = (t2, richtung) => {
    const tk = toks[t2 + richtung];
    if (!tk) return "ws";
    if (tk.art === "text") return klasse(text[richtung < 0 ? tk.bis - 1 : tk.von]);
    return "punkt";
  };
  const delims = [];
  for (let t2 = 0; t2 < toks.length; t2++) {
    const tk = toks[t2];
    if (tk.art !== "delim") continue;
    const vor = nachbar(t2, -1);
    const nach = nachbar(t2, 1);
    const links = nach !== "ws" && (nach !== "punkt" || vor !== "sonst");
    const rechts = vor !== "ws" && (vor !== "punkt" || nach !== "sonst");
    if (tk.ch === "*") {
      tk.kannAuf = links;
      tk.kannZu = rechts;
    } else if (tk.ch === "_") {
      tk.kannAuf = links && (!rechts || vor === "punkt");
      tk.kannZu = rechts && (!links || nach === "punkt");
    } else {
      tk.kannAuf = nach !== "ws";
      tk.kannZu = vor !== "ws";
    }
    delims.push(t2);
  }
  const laenge = /* @__PURE__ */ new Map();
  for (const d of delims) laenge.set(d, toks[d].n);
  const tot = /* @__PURE__ */ new Set();
  let paarNr = 0;
  for (let ci = 0; ci < delims.length; ci++) {
    const c = toks[delims[ci]];
    if (!c.kannZu || tot.has(delims[ci])) continue;
    while (c.n > 0) {
      let oi = ci - 1;
      let gefunden = -1;
      for (; oi >= 0; oi--) {
        const o2 = toks[delims[oi]];
        if (tot.has(delims[oi]) || o2.ch !== c.ch || !o2.kannAuf || o2.n <= 0) continue;
        if (c.ch === "*" || c.ch === "_") {
          const lo = laenge.get(delims[oi]);
          const lc = laenge.get(delims[ci]);
          if ((o2.kannZu || c.kannAuf) && (lo + lc) % 3 === 0 && !(lo % 3 === 0 && lc % 3 === 0)) continue;
        }
        gefunden = oi;
        break;
      }
      if (gefunden < 0) break;
      const o = toks[delims[gefunden]];
      let nutz = 2;
      let key;
      if (c.ch === "*" || c.ch === "_") {
        nutz = o.n >= 2 && c.n >= 2 ? 2 : 1;
        key = nutz === 2 ? "b" : "i";
      } else key = c.ch === "~" ? "s" : "bg";
      const nr = ++paarNr;
      o.verbraucht.push({ von: o.von + o.n - nutz, bis: o.von + o.n, key, auf: true, paar: nr });
      const cStart = c.von + (laenge.get(delims[ci]) - c.n);
      c.verbraucht.push({ von: cStart, bis: cStart + nutz, key, auf: false, paar: nr });
      o.n -= nutz;
      c.n -= nutz;
      for (let x = gefunden + 1; x < ci; x++) tot.add(delims[x]);
    }
  }
  const z = [];
  const marken = [];
  const aktiv = [];
  const offen = /* @__PURE__ */ new Map();
  const mische = () => {
    const a = {};
    const h = {};
    for (const l of aktiv) {
      Object.assign(a, l.a);
      if (l.html) Object.assign(h, l.a);
    }
    return { a, h };
  };
  const zeichen = (von, bis, sp, lit) => {
    for (let p = von; p < bis; p++) {
      const { a, h } = mische();
      const zz = { ch: text[p], pos: p, a, h, sp };
      if (lit) zz.lit = true;
      z.push(zz);
    }
  };
  const markeAuf = (von, bis, html, id, a) => {
    marken.push(html ? { von, bis, html, auf: true, partner: -1, a } : { von, bis, html, auf: true, partner: -1 });
    offen.set(id, marken.length - 1);
    aktiv.push({ a, html, id });
  };
  const markeZu = (von, bis, html, id) => {
    const p = offen.get(id);
    marken.push({ von, bis, html, auf: false, partner: p });
    marken[p].partner = marken.length - 1;
    const idx = aktiv.findIndex((l) => l.id === id);
    if (idx >= 0) aktiv.splice(idx, 1);
  };
  for (let t2 = 0; t2 < toks.length; t2++) {
    const tk = toks[t2];
    if (tk.art === "text") zeichen(tk.von, tk.bis, 0, false);
    else if (tk.art === "sperre") zeichen(tk.von, tk.bis, tk.gruppe, false);
    else if (tk.art === "auf") markeAuf(tk.von, tk.bis, true, "h" + t2, tk.a);
    else if (tk.art === "zu") markeZu(tk.von, tk.bis, true, "h" + tk.partner);
    else {
      const teile = tk.verbraucht.slice().sort((x, y) => x.von - y.von);
      let p = tk.von;
      for (const v of teile) {
        if (v.von > p) zeichen(p, v.von, 0, true);
        if (v.auf) markeAuf(v.von, v.bis, false, "m" + v.paar, { [v.key]: v.key === "bg" ? "" : true });
        else markeZu(v.von, v.bis, false, "m" + v.paar);
        p = v.bis;
      }
      if (p < tk.bis) zeichen(p, tk.bis, 0, true);
    }
  }
  return { text, praefix, z, marken, fremd };
}
var MD_KEYS = ["b", "i", "s", "m"];
var HTML_KEYS = ["hb", "hi", "hs", "hm", "u", "bg", "c", "gr"];
var ERSATZ = { b: "hb", i: "hi", s: "hs", m: "hm" };
function auf(k, v) {
  switch (k) {
    case "b":
      return "**";
    case "i":
      return "*";
    case "s":
      return "~~";
    case "m":
      return "==";
    case "hb":
      return "<b>";
    case "hi":
      return "<i>";
    case "hs":
      return "<s>";
    case "hm":
      return "<mark>";
    case "u":
      return "<u>";
    case "bg":
      return `<mark style="background:${v}">`;
    case "c":
      return `<span style="color:${v}">`;
    case "gr":
      return `<span style="${GROSS_STIL}">`;
  }
}
function zu(k) {
  switch (k) {
    case "b":
      return "**";
    case "i":
      return "*";
    case "s":
      return "~~";
    case "m":
      return "==";
    case "hb":
      return "</b>";
    case "hi":
      return "</i>";
    case "hs":
      return "</s>";
    case "hm":
    case "bg":
      return "</mark>";
    case "u":
      return "</u>";
    case "c":
    case "gr":
      return "</span>";
  }
}
function bereiche(w, k) {
  const out = [];
  let s = -1;
  for (let i = 0; i <= w.length; i++) {
    const hat = i < w.length && w[i][k] !== void 0;
    if (hat && s < 0) s = i;
    if (!hat && s >= 0) {
      out.push([s, i]);
      s = -1;
    }
  }
  return out;
}
function serialisiere(zeile) {
  const zs = zeile.z;
  const n = zs.length;
  const w = zs.map((z) => {
    const o = {};
    if (z.a.b) o.b = "1";
    if (z.a.i) o.i = "1";
    if (z.a.s) o.s = "1";
    if (z.a.bg === "") o.m = "1";
    if (!z.sp) {
      if (z.a.u) o.u = "1";
      if (z.a.gr) o.gr = "1";
      if (z.a.c) o.c = z.a.c;
      if (z.a.bg) o.bg = z.a.bg;
    }
    return o;
  });
  const leer = (i) => WS.test(zs[i].ch);
  for (const k of MD_KEYS) {
    for (let [s, e] of bereiche(w, k)) {
      while (s < e && leer(s)) delete w[s++][k];
      while (e > s && leer(e - 1)) delete w[--e][k];
      if (s < e && zs[s].sp && s > 0 && zs[s - 1].sp === zs[s].sp) for (let x = s; x < e && zs[x].sp === zs[s].sp; x++) delete w[x][k];
      if (s < e && zs[e - 1].sp && e < n && zs[e].sp === zs[e - 1].sp) for (let x = e - 1; x >= s && zs[x].sp === zs[e - 1].sp; x--) delete w[x][k];
    }
  }
  for (const k of ["u", "bg", "c", "gr"]) {
    for (let s = 0; s < n; ) {
      const v = w[s][k];
      let e = s + 1;
      if (v === void 0) {
        s = e;
        continue;
      }
      while (e < n && w[e][k] === v) e++;
      const ende = e;
      while (s < e && leer(s)) delete w[s++][k];
      while (e > s && leer(e - 1)) delete w[--e][k];
      s = ende;
    }
  }
  const hatHtml = (i) => HTML_KEYS.some((k) => w[i][k] !== void 0);
  const zuHtml = (k, s, e) => {
    for (let x = s; x < e; x++) {
      delete w[x][k];
      if (!zs[x].sp) w[x][ERSATZ[k]] = "1";
    }
  };
  for (let runde = 0; runde < 4; runde++) {
    let geaendert = false;
    for (const k of ["b", "i"]) {
      const anderer = k === "b" ? "i" : "b";
      for (const [s, e] of bereiche(w, k)) {
        let ok = true;
        for (let x = s; x < e; x++) if (zs[x].lit || !zs[x].sp && (zs[x].ch === "*" || zs[x].ch === "_")) ok = false;
        const endetHier = (i, kk) => i >= 0 && w[i][kk] !== void 0 && (i + 1 >= n || w[i + 1][kk] === void 0);
        const beginntHier = (i, kk) => i < n && w[i][kk] !== void 0 && (i === 0 || w[i - 1][kk] === void 0);
        if (endetHier(s - 1, anderer) || beginntHier(e, anderer)) ok = false;
        if (k === "i" && beginntHier(s, "b") !== endetHier(e - 1, "b")) ok = false;
        const andereMd = (i, j) => MD_KEYS.some((kk) => kk !== k && w[i][kk] !== void 0 && (j < 0 || j >= n || w[j][kk] === void 0));
        const vor = s === 0 ? "ws" : hatHtml(s - 1) || andereMd(s - 1, s) ? "punkt" : klasse(zs[s - 1].ch);
        const erst = hatHtml(s) || andereMd(s, s - 1) ? "punkt" : klasse(zs[s].ch);
        const letzt = hatHtml(e - 1) || andereMd(e - 1, e) ? "punkt" : klasse(zs[e - 1].ch);
        const nach = e === n ? "ws" : hatHtml(e) || andereMd(e, e - 1) ? "punkt" : klasse(zs[e].ch);
        if (erst === "punkt" && vor === "sonst") ok = false;
        if (letzt === "punkt" && nach === "sonst") ok = false;
        if (!ok) {
          zuHtml(k, s, e);
          geaendert = true;
        }
      }
    }
    if (!geaendert) break;
  }
  const stapel = [];
  const pos = [];
  let out = zeile.praefix;
  const weite = (k, v, i) => {
    let j = i;
    while (j < n && w[j][k] === v) j++;
    return j - i;
  };
  for (let i = 0; i <= n; i++) {
    const soll = i < n ? w[i] : {};
    let halten = stapel.length;
    for (let j = 0; j < stapel.length; j++) {
      if (soll[stapel[j].k] !== stapel[j].v) {
        halten = j;
        break;
      }
    }
    const fehlt = (k) => soll[k] !== void 0 && !stapel.slice(0, halten).some((e) => e.k === k);
    if (MD_KEYS.some(fehlt)) {
      const ersteHtml = stapel.slice(0, halten).findIndex((e) => HTML_KEYS.includes(e.k));
      if (ersteHtml >= 0) halten = ersteHtml;
    }
    while (stapel.length > halten) out += zu(stapel.pop().k);
    for (const gruppe of [MD_KEYS, HTML_KEYS]) {
      const neu = gruppe.filter(fehlt).map((k) => ({ k, v: soll[k], w: weite(k, soll[k], i) }));
      neu.sort((x, y) => y.w - x.w);
      for (const e of neu) {
        out += auf(e.k, e.v);
        stapel.push({ k: e.k, v: e.v });
      }
    }
    if (i < n) {
      pos.push(out.length);
      out += zs[i].ch;
    }
  }
  return { text: out, pos };
}
function unterschied(alt, neu) {
  const out = [];
  let a = alt.praefix.length;
  let b = alt.praefix.length;
  for (let i = 0; i <= alt.z.length; i++) {
    const aEnd = i < alt.z.length ? alt.z[i].pos : alt.text.length;
    const bEnd = i < alt.z.length ? neu.pos[i] : neu.text.length;
    const altL = alt.text.slice(a, aEnd);
    const neuL = neu.text.slice(b, bEnd);
    if (altL !== neuL) out.push({ von: a, bis: aEnd, text: neuL });
    a = aEnd + 1;
    b = bEnd + 1;
  }
  return out;
}
function index(zeile, vonOff, bisOff) {
  let a = zeile.z.findIndex((z) => z.pos >= vonOff);
  if (a < 0) a = zeile.z.length;
  let b = zeile.z.findIndex((z) => z.pos >= bisOff);
  if (b < 0) b = zeile.z.length;
  return [a, Math.max(a, b)];
}
function kuerze(zeile, a, b) {
  while (a < b && WS.test(zeile.z[a].ch)) a++;
  while (b > a && WS.test(zeile.z[b - 1].ch)) b--;
  return [a, b];
}
var HTML_ATTR = /* @__PURE__ */ new Set(["u", "gr", "c", "bg"]);
function zaehlt(z, key, wert) {
  if (WS.test(z.ch)) return false;
  if (z.sp && HTML_ATTR.has(key) && !(key === "bg" && wert === "")) return false;
  return true;
}
function hatAlle(zeile, a, b, key, wert) {
  let gesehen = false;
  for (let i = a; i < b; i++) {
    const z = zeile.z[i];
    if (!zaehlt(z, key, wert)) continue;
    gesehen = true;
    if (z.a[key] !== wert) return "nein";
  }
  return gesehen ? "ja" : "leer";
}
function setze(zeile, a, b, key, wert) {
  for (let i = a; i < b; i++) {
    if (wert === void 0) delete zeile.z[i].a[key];
    else zeile.z[i].a[key] = wert;
  }
}
function loescheAlles(zeile, a, b) {
  for (let i = a; i < b; i++) zeile.z[i].a = {};
}
function wortBei(zeile, off) {
  const wort = /[\p{L}\p{N}]/u;
  let i = zeile.z.findIndex((z) => z.pos >= off);
  if (i < 0) i = zeile.z.length;
  let a = i;
  let b = i;
  while (a > 0 && wort.test(zeile.z[a - 1].ch) && !zeile.z[a - 1].sp) a--;
  while (b < zeile.z.length && wort.test(zeile.z[b].ch) && !zeile.z[b].sp) b++;
  return b > a ? [a, b] : null;
}
function brauchtOrdnung(zeile) {
  const html = zeile.marken.filter((m) => m.html && m.auf);
  if (!html.length) return false;
  for (const m of html) {
    const ende = zeile.marken[m.partner].von;
    for (const x of zeile.marken) if (!x.html && x.von >= m.bis && x.bis <= ende) return true;
    for (const z of zeile.z) if (z.sp && z.pos >= m.bis && z.pos < ende) return true;
  }
  return false;
}
function istUnserHtml(html) {
  if (html.includes("\n") || html.length > 5e3) return false;
  const z = parse(html);
  return !z.fremd && z.marken.some((m) => m.html);
}
function klartext(zeile) {
  return zeile.z.map((z) => z.ch).join("");
}
function passt(sollPraefix, soll, ist) {
  const d = soll.length - ist.z.length;
  if (d < 0) return false;
  let kopf = "";
  for (let i = 0; i < d; i++) {
    if (!WS.test(soll[i].ch) || soll[i].sp) return false;
    kopf += soll[i].ch;
  }
  if (sollPraefix + kopf !== ist.praefix) return false;
  for (let i = 0; i < ist.z.length; i++) {
    const s = soll[i + d];
    const x = ist.z[i];
    if (s.ch !== x.ch) return false;
    if (WS.test(s.ch) || s.sp || x.sp) continue;
    for (const k of ALLE_KEYS) if (s.a[k] !== x.a[k]) return false;
  }
  return true;
}
function schreibeSicher(zeile) {
  const erst = serialisiere(zeile);
  const gelesen = parse(erst.text);
  if (passt(zeile.praefix, zeile.z, gelesen)) return erst;
  const geschuetzt = [];
  let g = 1e5;
  for (const z of zeile.z) {
    if (!z.sp && (z.lit || z.ch === "*" || z.ch === "_")) {
      g++;
      geschuetzt.push({ ...z, ch: "\\", sp: g, a: { ...z.a } }, { ...z, sp: g, a: { ...z.a } });
    } else geschuetzt.push(z);
  }
  const zwei = serialisiere({ praefix: zeile.praefix, z: geschuetzt });
  const gelesen2 = parse(zwei.text);
  if (!passt(zeile.praefix, geschuetzt, gelesen2)) return null;
  const pos = [];
  let j = 0;
  for (const z of zeile.z) {
    if (!z.sp && (z.lit || z.ch === "*" || z.ch === "_")) {
      pos.push(zwei.pos[j]);
      j += 2;
    } else pos.push(zwei.pos[j++]);
  }
  return { text: zwei.text, pos };
}

// src/farbe.ts
function hexZuRgb(hex) {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function hell(c) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function kontrast(a, b) {
  const x = hell(a);
  const y = hell(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function zuHex(c) {
  return "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}
function lesbar(farbe, hintergrund, ziel = 4.5) {
  const c = hexZuRgb(farbe);
  if (!c || farbe.length !== 7) return farbe;
  if (kontrast(c, hintergrund) >= ziel) return farbe;
  const zielFarbe = hell(hintergrund) < 0.5 ? [255, 255, 255] : [0, 0, 0];
  let lo = 0;
  let hi = 1;
  let best = zielFarbe;
  for (let i = 0; i < 12; i++) {
    const t2 = (lo + hi) / 2;
    const m = [c[0] + (zielFarbe[0] - c[0]) * t2, c[1] + (zielFarbe[1] - c[1]) * t2, c[2] + (zielFarbe[2] - c[2]) * t2];
    if (kontrast(m, hintergrund) >= ziel) {
      best = m;
      hi = t2;
    } else lo = t2;
  }
  return zuHex(best);
}
function leseHintergrund(doc) {
  const probe = doc.body.createDiv();
  probe.style.cssText = "position:absolute;visibility:hidden;background-color:var(--background-primary)";
  const v = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(v);
  if (m) return [+m[1], +m[2], +m[3]];
  return doc.body.classList.contains("theme-dark") ? [30, 30, 30] : [255, 255, 255];
}

// src/ansicht.ts
var eigen = import_state.Annotation.define();
var neuZeichnen = import_state.StateEffect.define();
var anzeige = { hintergrund: [255, 255, 255], anpassen: true, an: true };
function stilAus(a) {
  const s = [];
  if (a.c) s.push("color:" + (anzeige.anpassen ? lesbar(a.c, anzeige.hintergrund) : a.c));
  if (a.bg !== void 0) s.push("background-color:" + (a.bg || "var(--text-highlight-bg)"));
  const linien = [a.u ? "underline" : "", a.s ? "line-through" : ""].filter(Boolean).join(" ");
  if (linien) s.push("text-decoration-line:" + linien);
  if (a.gr) s.push("font-size:1.25em");
  if (a.b) s.push("font-weight:var(--bold-weight,700)");
  if (a.i) s.push("font-style:italic");
  return s.join(";");
}
var LEER = [];
var zwischenspeicher = /* @__PURE__ */ new Map();
function tagsDerZeile(text) {
  if (!text.includes("<")) return LEER;
  let t2 = zwischenspeicher.get(text);
  if (t2) return t2;
  const z = parse(text);
  t2 = z.marken.filter((m) => m.html).map((m) => {
    const pv = z.marken[m.partner].von;
    let a = m.a;
    if (m.auf && a) {
      const erstes = z.z.find((c) => c.pos >= m.bis && c.pos < pv);
      if (erstes) {
        a = { ...a };
        if (erstes.a.b) a.b = true;
        if (erstes.a.i) a.i = true;
        if (erstes.a.s) a.s = true;
        if (erstes.a.bg === "" && a.bg === void 0) a.bg = "";
      }
    }
    return { von: m.von, bis: m.bis, auf: m.auf, pv, pb: z.marken[m.partner].bis, a };
  });
  if (zwischenspeicher.size > 4e3) zwischenspeicher.clear();
  zwischenspeicher.set(text, t2);
  return t2;
}
function istCode(state, pos) {
  const name = (0, import_language.syntaxTree)(state).resolveInner(pos, 1).type.name;
  return /codeblock|frontmatter|hmd-comment|math/i.test(name);
}
function livePreview(state) {
  return anzeige.an && state.field(import_obsidian.editorLivePreviewField, false) === true;
}
var VERSTECKT = import_view.Decoration.replace({});
function baue(view) {
  if (!livePreview(view.state)) return { deko: import_view.Decoration.none, atome: import_view.Decoration.none };
  const alle = [];
  const atome = [];
  const doc = view.state.doc;
  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = doc.lineAt(pos);
      const tags = tagsDerZeile(line.text);
      if (tags.length && !istCode(view.state, line.from)) {
        for (const t2 of tags) {
          const r = VERSTECKT.range(line.from + t2.von, line.from + t2.bis);
          alle.push(r);
          atome.push(r);
          if (t2.auf && t2.a && t2.pv > t2.bis) {
            const stil = stilAus(t2.a);
            if (stil) alle.push(import_view.Decoration.mark({ attributes: { style: stil }, class: t2.a.bg !== void 0 ? "evl-f evl-marker" : "evl-f" }).range(line.from + t2.bis, line.from + t2.pv));
          }
        }
      }
      pos = line.to + 1;
    }
  }
  return { deko: import_view.Decoration.set(alle, true), atome: import_view.Decoration.set(atome, true) };
}
var anzeigePlugin = import_view.ViewPlugin.fromClass(
  class {
    constructor(view) {
      const b = baue(view);
      this.deko = b.deko;
      this.atome = b.atome;
    }
    update(u) {
      const lp = u.startState.field(import_obsidian.editorLivePreviewField, false) !== u.state.field(import_obsidian.editorLivePreviewField, false);
      if (u.docChanged || u.viewportChanged || lp || u.transactions.some((t2) => t2.effects.some((e) => e.is(neuZeichnen))) || (0, import_language.syntaxTree)(u.startState) !== (0, import_language.syntaxTree)(u.state)) {
        const b = baue(u.view);
        this.deko = b.deko;
        this.atome = b.atome;
      }
    }
  },
  { decorations: (v) => v.deko }
);
function absTags(state, zeile1, zeile2) {
  const out = [];
  for (let nr = zeile1; nr <= zeile2; nr++) {
    const line = state.doc.line(nr);
    const tags = tagsDerZeile(line.text);
    if (!tags.length || istCode(state, line.from)) continue;
    for (const t2 of tags) out.push({ von: line.from + t2.von, bis: line.from + t2.bis, auf: t2.auf, pv: line.from + t2.pv, pb: line.from + t2.pb, src: line.text.slice(t2.von, t2.bis) });
  }
  return out;
}
function hatLeeresPaar(z) {
  for (const m of z.marken) {
    if (!m.html || !m.auf) continue;
    const ende = z.marken[m.partner].von;
    if (!z.z.some((c) => c.pos >= m.bis && c.pos < ende)) return true;
  }
  return false;
}
function ueberspringe(tr) {
  const st = tr.startState;
  if (!tr.selection || !tr.isUserEvent("select") || tr.isUserEvent("select.pointer") || !livePreview(st)) return tr;
  const alt = st.selection;
  const neu = tr.selection;
  if (alt.ranges.length !== 1 || neu.ranges.length !== 1 || !alt.main.empty || !neu.main.empty) return tr;
  const a = alt.main.head;
  const b = neu.main.head;
  if (a === b) return tr;
  const line = st.doc.lineAt(a);
  if (b < line.from || b > line.to) return tr;
  const tags = absTags(st, line.number, line.number);
  if (!tags.length) return tr;
  let p = Math.min(a, b);
  const ende = Math.max(a, b);
  for (let weiter = true; weiter && p < ende; ) {
    weiter = false;
    for (const t2 of tags) {
      if (t2.von === p && t2.bis <= ende) {
        p = t2.bis;
        weiter = true;
      }
    }
  }
  if (p !== ende) return tr;
  let ziel = b;
  if (b > a && b < line.to) ziel = line.from + (0, import_state.findClusterBreak)(line.text, b - line.from, true);
  else if (b < a && b > line.from) ziel = line.from + (0, import_state.findClusterBreak)(line.text, b - line.from, false);
  if (ziel === b) return tr;
  for (const t2 of tags) if (ziel > t2.von && ziel < t2.bis) ziel = b > a ? t2.bis : t2.von;
  return { selection: import_state.EditorSelection.cursor(ziel), effects: tr.effects, userEvent: tr.annotation(import_state.Transaction.userEvent), scrollIntoView: true };
}
function filtere(tr) {
  if (!tr.docChanged && !tr.annotation(eigen)) return ueberspringe(tr);
  if (!tr.docChanged || tr.annotation(eigen)) return tr;
  const st = tr.startState;
  if (!livePreview(st)) return tr;
  if (tr.isUserEvent("undo") || tr.isUserEvent("redo")) return tr;
  const ev = tr.annotation(import_state.Transaction.userEvent);
  if (!ev) return tr;
  let groesse = 0;
  let anzahl = 0;
  tr.changes.iterChanges((fa, ta, fb, tb) => {
    groesse += ta - fa + (tb - fb);
    anzahl++;
  });
  if (groesse > 5e4 || anzahl > 50) return tr;
  const doc = st.doc;
  const nutzer = tr.isUserEvent("input") || tr.isUserEvent("delete");
  const aes = [];
  let anders = false;
  let spec1 = null;
  if (nutzer) {
    tr.changes.iterChanges((fa, ta, fb, tb, ins) => {
      const ae = { fa, ta, fb, tb, ins: ins.toString(), pre: "", reop: "", kept: "" };
      const l1 = doc.lineAt(fa);
      const l2 = doc.lineAt(ta);
      if (l2.number - l1.number <= 300) {
        const tags = absTags(st, l1.number, l2.number);
        if (tags.length) {
          const behalten = tags.filter((t2) => t2.von >= fa && t2.bis <= ta && !(t2.pv >= fa && t2.pb <= ta));
          ae.kept = behalten.map((t2) => t2.src).join("");
          if (ae.ins.includes("\n")) {
            const offen = tags.filter((t2) => t2.auf && t2.bis <= fa && t2.pv >= fa);
            ae.pre = offen.slice().reverse().map((t2) => doc.sliceString(t2.pv, t2.pb)).join("");
            ae.reop = offen.map((t2) => t2.src).join("");
          }
          if (ae.kept || ae.pre) anders = true;
        }
      }
      aes.push(ae);
    });
    const einzel = aes.length === 1 ? aes[0] : null;
    if (einzel && tr.isUserEvent("delete") && !einzel.ins && einzel.ta > einzel.fa && einzel.kept.length === einzel.ta - einzel.fa) {
      const vor = !tr.isUserEvent("delete.forward");
      let p = vor ? einzel.fa : einzel.ta;
      const line = doc.lineAt(p);
      const tags = absTags(st, line.number, line.number);
      for (let weiter = true; weiter; ) {
        weiter = false;
        for (const t2 of tags) {
          if (vor && t2.bis === p) {
            p = t2.von;
            weiter = true;
          } else if (!vor && t2.von === p) {
            p = t2.bis;
            weiter = true;
          }
        }
      }
      let von = p;
      let bis = p;
      if (vor) {
        if (p > line.from) von = line.from + (0, import_state.findClusterBreak)(line.text, p - line.from, false);
        else if (line.from > 0) von = line.from - 1;
      } else {
        if (p < line.to) bis = line.from + (0, import_state.findClusterBreak)(line.text, p - line.from, true);
        else if (line.to < doc.length) bis = line.to + 1;
      }
      spec1 = von === bis ? { selection: st.selection } : { changes: { from: von, to: bis }, selection: import_state.EditorSelection.cursor(von), userEvent: ev, scrollIntoView: true };
      if (von === bis) return spec1;
    } else if (anders) {
      const ort = (q) => {
        let d = 0;
        for (const ae of aes) {
          const len = ae.ins.length;
          if (q < ae.fb) break;
          if (q <= ae.tb) {
            const o = q - ae.fb;
            if (o === 0 && len > 0) return q + d;
            return ae.fb + d + ae.pre.length + o + (o === len ? ae.reop.length : 0);
          }
          d += ae.pre.length + ae.reop.length + ae.kept.length;
        }
        return q + d;
      };
      spec1 = {
        changes: aes.map((ae) => ({ from: ae.fa, to: ae.ta, insert: ae.pre + ae.ins + ae.reop + ae.kept })),
        selection: import_state.EditorSelection.create(tr.newSelection.ranges.map((r) => import_state.EditorSelection.range(ort(r.anchor), ort(r.head))), tr.newSelection.mainIndex),
        effects: tr.effects,
        userEvent: ev,
        scrollIntoView: tr.scrollIntoView
      };
    }
  }
  const t1 = spec1 ? st.update({ ...spec1, filter: false }) : tr;
  const neu = t1.newDoc;
  const zeilen = /* @__PURE__ */ new Set();
  t1.changes.iterChangedRanges((_fa, _ta, fb, tb) => {
    const a = neu.lineAt(fb).number;
    const b = neu.lineAt(tb).number;
    for (let nr = a; nr <= b && zeilen.size < 300; nr++) zeilen.add(nr);
  });
  const zurueck = t1.changes.invertedDesc;
  const aufraeumen = [];
  for (const nr of zeilen) {
    const line = neu.line(nr);
    if (!line.text.includes("<")) continue;
    if (istCode(st, Math.min(doc.length, zurueck.mapPos(line.from, 1)))) continue;
    const z = parse(line.text);
    if (!brauchtOrdnung(z) && !hatLeeresPaar(z)) continue;
    const geschrieben = schreibeSicher(z);
    if (!geschrieben) continue;
    for (const c of unterschied(z, geschrieben)) aufraeumen.push({ from: line.from + c.von, to: line.from + c.bis, insert: c.text });
  }
  if (!aufraeumen.length) return spec1 ?? tr;
  return [spec1 ?? tr, { changes: aufraeumen, sequential: true }];
}
var eingabeFilter = import_state.EditorState.transactionFilter.of((tr) => {
  try {
    return filtere(tr);
  } catch (e) {
    console.error("Evergreen Toolbar: Eingabefilter", e);
    return tr;
  }
});
function editorErweiterung() {
  return [anzeigePlugin, import_view.EditorView.atomicRanges.of((view) => view.plugin(anzeigePlugin)?.atome ?? import_view.Decoration.none), eingabeFilter];
}
function obsidianEinbettungAbschalten() {
  const D = import_view.Decoration;
  const original = D.replace;
  const ersatz = function(spec) {
    try {
      const s = spec;
      if (anzeige.an && s && s.widget && typeof s.widget.html === "string" && !s.block && istUnserHtml(s.widget.html)) return import_view.Decoration.mark({ class: "evl-html" });
    } catch (e) {
      console.error("Evergreen Toolbar: Einbettung", e);
    }
    return original.call(this, spec);
  };
  D.replace = ersatz;
  return () => {
    if (D.replace === ersatz) D.replace = original;
  };
}

// src/befehle.ts
var import_obsidian2 = require("obsidian");
var import_view2 = require("@codemirror/view");
var import_state2 = require("@codemirror/state");

// src/sprache.ts
var deutsch = false;
function setzeSprache(code) {
  deutsch = /^de([-_]|$)/i.test(code ?? "");
}
function istDeutsch() {
  return deutsch;
}
var EN = {
  // Leiste
  "Formatierung": "Formatting",
  "Einf\xFCgen: Tabelle, Trennlinie, Zitat, Bild, Emoji": "Insert: table, divider, quote, image, emoji",
  "Einf\xFCgen": "Insert",
  "R\xFCckg\xE4ngig": "Undo",
  "Wiederholen": "Redo",
  "Textstil: normaler Text oder \xDCberschrift": "Text style: normal text or heading",
  "Gro\xDFe Schrift an oder aus": "Large text on or off",
  "Schriftfarbe": "Text color",
  "Fett": "Bold",
  "Kursiv": "Italic",
  "Unterstrichen": "Underline",
  "Durchgestrichen": "Strikethrough",
  "Textmarker": "Highlighter",
  "Aufz\xE4hlung": "Bullet list",
  "Nummerierung": "Numbered list",
  "Checkliste": "Checklist",
  "Link einf\xFCgen": "Insert link",
  "Einr\xFCcken (in Listen)": "Indent (in lists)",
  "Ausr\xFCcken (in Listen)": "Outdent (in lists)",
  "Formatierung entfernen": "Clear formatting",
  "{name}: zuletzt benutzte Farbe anwenden oder entfernen": "{name}: apply or remove the last used color",
  "{name}: Farbe w\xE4hlen": "{name}: choose a color",
  "\xDC": "H",
  "Gelb (Standard)": "Yellow (default)",
  "Farbe entfernen": "Remove color",
  "Marker entfernen": "Remove highlight",
  // Textstil
  "Normaler Text": "Normal text",
  "\xDCberschrift 1": "Heading 1",
  "\xDCberschrift 2": "Heading 2",
  "\xDCberschrift 3": "Heading 3",
  "\xDCberschrift 4": "Heading 4",
  // Menü „Einfügen“
  "Tabelle": "Table",
  "Trennlinie": "Divider",
  "Zitat": "Quote",
  "Bild oder Datei": "Image or file",
  "Emoji suchen, zum Beispiel Feuer": "Search emoji, for example fire",
  "Emoji suchen": "Search emoji",
  "{name} einf\xFCgen": "Insert {name}",
  "Treffer": "Results",
  "Nichts gefunden. Versuch ein anderes Wort, zum Beispiel \u201EHerz\u201C oder \u201ELicht\u201C.": "Nothing found. Try another word, for example \u201Cheart\u201D or \u201Clight\u201D.",
  "Meine": "Mine",
  "Zuletzt benutzt": "Recently used",
  // Befehle
  "Checkliste an oder aus": "Checklist on or off",
  "Trennlinie einf\xFCgen": "Insert divider",
  "Schriftfarbe w\xE4hlen": "Choose text color",
  "Schriftfarbe: zuletzt benutzte anwenden": "Text color: apply last used",
  "Textmarker w\xE4hlen": "Choose highlighter",
  "Textmarker: zuletzt benutzten anwenden": "Highlighter: apply last used",
  "Textstil w\xE4hlen (normaler Text, \xDCberschrift)": "Choose text style (normal text, heading)",
  "Evernote-Datei importieren (ENEX)": "Import Evernote file (ENEX)",
  // Hinweise
  "Einr\xFCcken und Ausr\xFCcken geht nur in Listen.": "Indent and outdent only work in lists.",
  "Das hat nicht geklappt. Die Notiz wurde nicht ver\xE4ndert.": "That did not work. The note was not changed.",
  "Diese Funktion gibt es in dieser Obsidian-Version nicht.": "This feature is not available in this version of Obsidian.",
  "Eine Zeile konnte nicht sicher formatiert werden und blieb unver\xE4ndert.": "One line could not be formatted safely and was left unchanged.",
  "{n} Zeilen konnten nicht sicher formatiert werden und blieben unver\xE4ndert.": "{n} lines could not be formatted safely and were left unchanged.",
  "Bitte zuerst Text markieren.": "Please select some text first.",
  // Link-Fenster
  "Bitte eine Adresse eintragen.": "Please enter an address.",
  "Adresse": "Address",
  "Zum Beispiel example.com": "For example example.com",
  "Text": "Text",
  "Was im Text stehen soll": "What the note should show",
  "Abbrechen": "Cancel",
  // Einstellungen
  "Schriftfarben": "Text colors",
  "Diese Farben zeigt der Knopf \u201ESchriftfarbe\u201C. \xC4ndere Name oder Farbe, l\xF6sche eine Farbe oder f\xFCge eine hinzu.": "These colors appear under the \u201CText color\u201D button. Change a name or color, delete a color or add one.",
  "Der erste Marker ist immer der gelbe Standard-Marker von Obsidian. Diese Farben kommen dazu.": "The first highlighter is always the default yellow one from Obsidian. These colors are added to it.",
  "Emojis": "Emojis",
  "Eigene Emojis": "Your emojis",
  "Diese Emojis stehen im Men\xFC \u201EEinf\xFCgen\u201C ganz oben unter \u201EMeine\u201C. Einfach hintereinander eintippen oder einf\xFCgen.": "These emojis appear at the top of the \u201CInsert\u201D menu under \u201CMine\u201D. Just type or paste them one after another.",
  "zum Beispiel \u{1F4A5} \u26A1 \u{1F4D6}": "for example \u{1F4A5} \u26A1 \u{1F4D6}",
  "Anzeige": "Display",
  "Farben gut lesbar machen": "Keep colors readable",
  "Passt zu helle oder zu dunkle Schriftfarben in der Anzeige an das helle oder dunkle Design an. Die Notiz selbst bleibt unver\xE4ndert.": "Adjusts text colors that are too light or too dark for the light or dark theme. Only the display changes, the note stays as it is.",
  "Farbigen Text wie in Evernote bearbeiten": "Edit colored text like in a rich text editor",
  "An: Der Code der Formatierung bleibt beim Schreiben versteckt. Aus: Obsidian zeigt farbige Stellen als festen Block und blendet beim Hineinklicken den Code ein.": "On: the formatting code stays hidden while you write. Off: Obsidian shows colored text as a fixed block and reveals the code when you click into it.",
  "iPhone": "iPhone",
  "Kn\xF6pfe in die Leiste \xFCber der Tastatur legen": "Add the buttons to the toolbar above the keyboard",
  "Tr\xE4gt die Kn\xF6pfe dieser Leiste in Obsidians eigene Leiste \xFCber der Handy-Tastatur ein. \xC4ndern kannst du das sp\xE4ter unter Einstellungen \u2192 Werkzeugleiste.": "Adds the buttons of this toolbar to Obsidian\u2019s own toolbar above the phone keyboard. You can change this later under Settings \u2192 Toolbar.",
  "Jetzt eintragen": "Add now",
  "Die Kn\xF6pfe sind eingetragen.": "The buttons have been added.",
  "Das hat nicht geklappt. Bitte die Kn\xF6pfe unter Einstellungen \u2192 Werkzeugleiste von Hand hinzuf\xFCgen.": "That did not work. Please add the buttons by hand under Settings \u2192 Toolbar.",
  "Eigene Leiste auch auf dem iPhone oben zeigen": "Also show the toolbar at the top on iPhone",
  "Normal aus: Auf dem iPhone nutzt du die Leiste \xFCber der Tastatur. Sie verdeckt keinen Text.": "Off by default: on iPhone you use the toolbar above the keyboard. It does not cover any text.",
  "Evernote": "Evernote",
  "Evernote-Datei importieren": "Import Evernote file",
  "Liest eine ENEX-Datei aus Evernote und beh\xE4lt Farben, Marker, gro\xDFe Schrift und Unterstreichung. Bestehende Notizen werden nie \xFCberschrieben.": "Reads an ENEX file from Evernote and keeps colors, highlights, large text and underline. Existing notes are never overwritten.",
  "Datei w\xE4hlen \u2026": "Choose file \u2026",
  "Name": "Name",
  "Name der Farbe": "Name of the color",
  "Wirklich l\xF6schen": "Really delete",
  "L\xF6schen": "Delete",
  "Farbe hinzuf\xFCgen": "Add color",
  "Neue Farbe": "New color",
  "Wirklich zur\xFCcksetzen": "Really reset",
  "Auf Standard zur\xFCcksetzen": "Reset to default",
  // Farbnamen
  "Rot": "Red",
  "Orange": "Orange",
  "Gelb": "Yellow",
  "Gr\xFCn": "Green",
  "T\xFCrkis": "Teal",
  "Blau": "Blue",
  "Lila": "Purple",
  "Pink": "Pink",
  "Braun": "Brown",
  "Grau": "Gray",
  "Rosa": "Rose",
  // Import
  "\u201E{pfad}\u201C ist eine Datei, kein Ordner.": "\u201C{pfad}\u201D is a file, not a folder.",
  "Ohne Titel": "Untitled",
  "{datei}: keine Notizen gefunden. Ist es eine ENEX-Datei?": "{datei}: no notes found. Is it an ENEX file?",
  "So bekommst du die Datei: In Evernote ein Notizbuch oder einzelne Notizen markieren, dann \u201EExportieren\u201C w\xE4hlen und das Format ENEX nehmen.": "How to get the file: select a notebook or single notes in Evernote, choose \u201CExport\u201D and pick the ENEX format.",
  "ENEX-Datei": "ENEX file",
  "Du kannst mehrere Dateien auf einmal w\xE4hlen.": "You can choose several files at once.",
  "Gew\xE4hlt: {dateien}": "Selected: {dateien}",
  "Noch keine Datei gew\xE4hlt.": "No file selected yet.",
  "Zielordner": "Target folder",
  "Ordner im Vault. Er wird angelegt, wenn es ihn noch nicht gibt.": "Folder in your vault. It is created if it does not exist yet.",
  "Vorhandene Notizen \xFCberspringen": "Skip existing notes",
  "An: Gibt es im Zielordner schon eine Notiz mit demselben Namen, bleibt sie unber\xFChrt. Aus: Die neue Notiz bekommt eine Nummer am Namen.": "On: if the target folder already has a note with the same name, it is left untouched. Off: the new note gets a number added to its name.",
  "Schlie\xDFen": "Close",
  "Importieren": "Import",
  "Bitte zuerst eine ENEX-Datei w\xE4hlen.": "Please choose an ENEX file first.",
  "Importiere: {titel} \u2026": "Importing: {titel} \u2026",
  "Fertig: {neu} importiert, {uebersprungen} \xFCbersprungen, {fehler} Fehler. Ordner: {ordner}": "Done: {neu} imported, {uebersprungen} skipped, {fehler} errors. Folder: {ordner}",
  "[verschl\xFCsselter Text]": "[encrypted text]",
  // Eigenschaften der importierten Notiz
  "erstellt": "created",
  "ge\xE4ndert": "updated",
  "quelle": "source"
};
function t(de, werte) {
  const s = deutsch ? de : EN[de] ?? de;
  return werte ? s.replace(/\{(\w+)\}/g, (ganz, k) => k in werte ? String(werte[k]) : ganz) : s;
}

// src/befehle.ts
function cmVon(editor) {
  const cm = editor.cm;
  if (!cm || !cm.state) return null;
  try {
    const fokus2 = cm.dom.ownerDocument.activeElement?.closest(".cm-editor");
    if (fokus2 && fokus2 !== cm.dom && cm.dom.contains(fokus2)) {
      const zelle = import_view2.EditorView.findFromDOM(fokus2);
      if (zelle) return zelle;
    }
  } catch {
  }
  return cm;
}
function inTabellenzelle(editor) {
  const haupt = editor.cm;
  const cm = cmVon(editor);
  return !!haupt && !!cm && cm !== haupt;
}
function fokus(editor) {
  const cm = cmVon(editor);
  if (cm) cm.focus();
  else editor.focus();
}
var TABELLENZEILE = /^\s*\|/;
var TRENNZEILE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
function zellen(text, von, bis) {
  const out = [];
  let a = von;
  for (let i = von; i <= bis; i++) {
    if (i === bis || text[i] === "|" && text[i - 1] !== "\\") {
      if (i > a) out.push([a, i]);
      a = i + 1;
    }
  }
  return out;
}
function zeileHatStrich(z, a, b) {
  for (let i = a; i < b; i++) if (z.z[i].ch === "|") return true;
  return false;
}
var MARKER = { b: "**", i: "*", s: "~~", bg: "==" };
function sammle(cm, ganzeZeile) {
  const state = cm.state;
  const doc = state.doc;
  const zeilen = /* @__PURE__ */ new Map();
  const stuecke = [];
  let leereStelle = null;
  const hole = (nr) => {
    let z = zeilen.get(nr);
    if (z) return z;
    const line = doc.line(nr);
    if (istCode(state, line.from)) return null;
    z = parse(line.text);
    zeilen.set(nr, z);
    return z;
  };
  for (const r of state.selection.ranges) {
    if (r.empty) {
      const line = doc.lineAt(r.head);
      const z = hole(line.number);
      if (!z) continue;
      if (ganzeZeile && TABELLENZEILE.test(line.text)) {
        if (!TRENNZEILE.test(line.text)) {
          for (const [v, e] of zellen(line.text, z.praefix.length, line.length)) {
            const [a, b] = kuerze(z, ...index(z, v, e));
            if (b > a) stuecke.push({ nr: line.number, a, b });
          }
        }
        continue;
      }
      const w = ganzeZeile ? kuerze(z, 0, z.z.length) : wortBei(z, r.head - line.from);
      if (w && w[1] > w[0] && !(TABELLENZEILE.test(line.text) && zeileHatStrich(z, w[0], w[1]))) stuecke.push({ nr: line.number, a: w[0], b: w[1] });
      else if (state.selection.ranges.length === 1) leereStelle = r.head;
      continue;
    }
    const l1 = doc.lineAt(r.from).number;
    const l2 = doc.lineAt(r.to).number;
    for (let nr = l1; nr <= l2; nr++) {
      const line = doc.line(nr);
      const z = hole(nr);
      if (!z) continue;
      const von = Math.max(r.from - line.from, z.praefix.length);
      const bis = Math.min(r.to - line.from, line.length);
      if (bis <= von) continue;
      const tabelle = TABELLENZEILE.test(line.text);
      if (tabelle && TRENNZEILE.test(line.text)) continue;
      for (const [v, e] of tabelle ? zellen(line.text, von, bis) : [[von, bis]]) {
        const [a, b] = kuerze(z, ...index(z, v, e));
        if (b > a) stuecke.push({ nr, a, b });
      }
    }
  }
  return { zeilen, stuecke, leereStelle };
}
function schreibe(cm, zeilen) {
  const doc = cm.state.doc;
  const changes = [];
  let abgelehnt = 0;
  for (const [nr, z] of zeilen) {
    const line = doc.line(nr);
    const neu = schreibeSicher(z);
    if (!neu) {
      abgelehnt++;
      continue;
    }
    if (neu.text === line.text) continue;
    for (const c of unterschied(parse(line.text), neu)) changes.push({ from: line.from + c.von, to: line.from + c.bis, insert: c.text });
  }
  if (abgelehnt) new import_obsidian2.Notice(abgelehnt === 1 ? t("Eine Zeile konnte nicht sicher formatiert werden und blieb unver\xE4ndert.") : t("{n} Zeilen konnten nicht sicher formatiert werden und blieben unver\xE4ndert.", { n: abgelehnt }));
  if (!changes.length) return;
  const cs = cm.state.changes(changes);
  const sel = import_state2.EditorSelection.create(
    cm.state.selection.ranges.map((r) => r.empty ? import_state2.EditorSelection.cursor(cs.mapPos(r.head, 1)) : r.anchor <= r.head ? import_state2.EditorSelection.range(cs.mapPos(r.anchor, 1), cs.mapPos(r.head, -1)) : import_state2.EditorSelection.range(cs.mapPos(r.anchor, -1), cs.mapPos(r.head, 1))),
    cm.state.selection.mainIndex
  );
  cm.dispatch({ changes: cs, selection: sel, annotations: eigen.of(true) });
}
function formatiere(editor, key, wert) {
  const cm = cmVon(editor);
  if (!cm) return;
  const { zeilen, stuecke, leereStelle } = sammle(cm, false);
  if (!stuecke.length) {
    const m = key === "bg" && wert !== "" ? void 0 : MARKER[key];
    if (leereStelle !== null && m) {
      cm.dispatch({ changes: { from: leereStelle, insert: m + m }, selection: import_state2.EditorSelection.cursor(leereStelle + m.length) });
    } else new import_obsidian2.Notice(t("Bitte zuerst Text markieren."));
    cm.focus();
    return;
  }
  let alle = true;
  for (const s of stuecke) if (hatAlle(zeilen.get(s.nr), s.a, s.b, key, wert) === "nein") alle = false;
  for (const s of stuecke) setze(zeilen.get(s.nr), s.a, s.b, key, alle ? void 0 : wert);
  schreibe(cm, zeilen);
  cm.focus();
}
function entferne(editor, key) {
  const cm = cmVon(editor);
  if (!cm) return;
  const { zeilen, stuecke } = sammle(cm, false);
  if (!stuecke.length) new import_obsidian2.Notice(t("Bitte zuerst Text markieren."));
  for (const s of stuecke) setze(zeilen.get(s.nr), s.a, s.b, key, void 0);
  schreibe(cm, zeilen);
  cm.focus();
}
function formatEntfernen(editor) {
  const cm = cmVon(editor);
  if (!cm) return;
  const { zeilen, stuecke } = sammle(cm, true);
  for (const s of stuecke) loescheAlles(zeilen.get(s.nr), s.a, s.b);
  schreibe(cm, zeilen);
  cm.focus();
}
var BLOCK = /^(\s*(?:>\s?)*)((?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[^\]]\][ \t]+)?)?(#{1,6}[ \t]+)?/;
function zeilenDerAuswahl(cm) {
  const doc = cm.state.doc;
  const nrn = /* @__PURE__ */ new Set();
  for (const r of cm.state.selection.ranges) {
    const l1 = doc.lineAt(r.from).number;
    let l2 = doc.lineAt(r.to).number;
    if (l2 > l1 && doc.line(l2).from === r.to) l2--;
    for (let nr = l1; nr <= l2; nr++) if (!istCode(cm.state, doc.line(nr).from)) nrn.add(nr);
  }
  return [...nrn];
}
function ersetzeAnfang(cm, baue2) {
  const doc = cm.state.doc;
  let nrn = zeilenDerAuswahl(cm);
  if (nrn.length > 1) nrn = nrn.filter((nr) => doc.line(nr).text.trim() !== "");
  const changes = [];
  for (const nr of nrn) {
    const line = doc.line(nr);
    const m = BLOCK.exec(line.text);
    const neu = baue2(m, line.text);
    if (neu !== null && neu !== m[0]) changes.push({ from: line.from, to: line.from + m[0].length, insert: neu });
  }
  if (!changes.length) return;
  const cs = cm.state.changes(changes);
  cm.dispatch({ changes: cs, selection: cm.state.selection.map(cs, 1), annotations: eigen.of(true) });
}
function ueberschrift(editor, stufe) {
  const cm = cmVon(editor);
  if (!cm) return;
  const doc = cm.state.doc;
  const nrn = zeilenDerAuswahl(cm);
  const schon = stufe > 0 && nrn.length > 0 && nrn.every((nr) => (BLOCK.exec(doc.line(nr).text)[3] ?? "").trim().length === stufe || doc.line(nr).text.trim() === "");
  const ziel = schon ? 0 : stufe;
  ersetzeAnfang(cm, (m) => m[1] + (ziel ? "#".repeat(ziel) + " " : m[2] ?? ""));
  cm.focus();
}
function checkliste(editor) {
  const cm = cmVon(editor);
  if (!cm) return;
  const doc = cm.state.doc;
  const nrn = zeilenDerAuswahl(cm).filter((nr) => doc.line(nr).text.trim() !== "");
  const istAufgabe = (t2) => /\[[^\]]\][ \t]+$/.test(BLOCK.exec(t2)[2] ?? "");
  const alle = nrn.length > 0 && nrn.every((nr) => istAufgabe(doc.line(nr).text));
  ersetzeAnfang(cm, (m, text) => alle ? m[1] : istAufgabe(text) ? null : m[1] + "- [ ] ");
  cm.focus();
}
function istListe(editor) {
  const cm = cmVon(editor);
  if (!cm) return false;
  const doc = cm.state.doc;
  return zeilenDerAuswahl(cm).some((nr) => !!BLOCK.exec(doc.line(nr).text)[2]);
}
var LinkFenster = class extends import_obsidian2.Modal {
  constructor(app, text, adresse, fertig) {
    super(app);
    this.text = text;
    this.adresse = adresse;
    this.fertig = fertig;
  }
  onOpen() {
    this.setTitle(t("Link einf\xFCgen"));
    const absenden = () => {
      let adr = this.adresse.trim();
      if (!adr) {
        new import_obsidian2.Notice(t("Bitte eine Adresse eintragen."));
        return;
      }
      if (!/^[a-z][a-z0-9+.-]*:/i.test(adr) && /^[^\s/]+\.[^\s/]+/.test(adr)) adr = "https://" + adr;
      this.close();
      this.fertig(this.text.trim() || adr, adr);
    };
    const enter = (el) => el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        absenden();
      }
    });
    let adrFeld = null;
    new import_obsidian2.Setting(this.contentEl).setName(t("Adresse")).setDesc(t("Zum Beispiel example.com")).addText((t2) => {
      t2.setPlaceholder("https://\u2026").setValue(this.adresse).onChange((v) => this.adresse = v);
      t2.inputEl.type = "url";
      enter(t2.inputEl);
      adrFeld = t2.inputEl;
    });
    new import_obsidian2.Setting(this.contentEl).setName(t("Text")).setDesc(t("Was im Text stehen soll")).addText((t2) => {
      t2.setValue(this.text).onChange((v) => this.text = v);
      enter(t2.inputEl);
    });
    new import_obsidian2.Setting(this.contentEl).addButton((b) => b.setButtonText(t("Abbrechen")).onClick(() => this.close())).addButton((b) => b.setButtonText(t("Link einf\xFCgen")).setCta().onClick(absenden));
    window.setTimeout(() => adrFeld?.focus(), 30);
  }
  onClose() {
    this.contentEl.empty();
  }
};
function linkEinfuegen(app, editor) {
  const cm = cmVon(editor);
  if (!cm) return;
  const r = cm.state.selection.main;
  const doc = cm.state.doc;
  let von = r.from;
  let bis = r.to;
  if (doc.lineAt(von).number !== doc.lineAt(bis).number) bis = doc.lineAt(von).to;
  const auswahl = doc.sliceString(von, bis);
  const istAdresse = /^(https?:\/\/|www\.)\S+$/i.test(auswahl.trim());
  new LinkFenster(app, istAdresse ? "" : auswahl, istAdresse ? auswahl.trim() : "", (text, adresse) => {
    const sauber2 = text.replace(/([\[\]\\])/g, "\\$1");
    const ziel = /[\s()]/.test(adresse) ? "<" + adresse + ">" : adresse;
    const neu = `[${sauber2}](${ziel})`;
    if (cm.state.doc.length < bis || cm.state.doc.sliceString(von, bis) !== auswahl) {
      von = bis = cm.state.selection.main.head;
    }
    cm.dispatch({ changes: { from: von, to: bis, insert: neu }, selection: import_state2.EditorSelection.cursor(von + neu.length), userEvent: "input" });
    cm.focus();
  }).open();
}
function zustand(cm) {
  const z = { b: false, i: false, s: false, u: false, gr: false, c: null, bg: null, stufe: 0, liste: "", zitat: false };
  const r = cm.state.selection.main;
  const line = cm.state.doc.lineAt(r.from);
  if (line.length > 5e3 || istCode(cm.state, line.from)) return z;
  const m = BLOCK.exec(line.text);
  z.zitat = m[1].includes(">");
  z.stufe = (m[3] ?? "").trim().length;
  if (m[2]) z.liste = /\[[^\]]\]/.test(m[2]) ? "aufgabe" : /^\d/.test(m[2]) ? "nummer" : "punkt";
  const zeile = parse(line.text);
  if (!zeile.z.length) return z;
  const off = r.from - line.from;
  let idx;
  if (r.empty) {
    idx = zeile.z.findIndex((c) => c.pos >= off) - 1;
    if (idx === -2) idx = zeile.z.length - 1;
    if (idx < 0) idx = 0;
  } else {
    idx = zeile.z.findIndex((c) => c.pos >= off && !/\s/.test(c.ch));
    if (idx < 0) return z;
  }
  const a = zeile.z[idx].a;
  z.b = !!a.b;
  z.i = !!a.i;
  z.s = !!a.s;
  z.u = !!a.u;
  z.gr = !!a.gr;
  z.c = a.c ?? null;
  z.bg = a.bg ?? null;
  return z;
}
function trennlinie(editor) {
  const cm = cmVon(editor);
  if (!cm) return;
  const line = cm.state.doc.lineAt(cm.state.selection.main.head);
  const leer = line.text.trim() === "";
  const davorLeer = line.number === 1 || cm.state.doc.line(line.number - 1).text.trim() === "";
  const text = leer ? davorLeer ? "---\n" : "\n---\n" : "\n\n---\n";
  const von = leer ? line.from : line.to;
  cm.dispatch({ changes: { from: von, to: line.to, insert: text }, selection: import_state2.EditorSelection.cursor(von + text.length), annotations: eigen.of(true), scrollIntoView: true });
  cm.focus();
}
function textEinfuegen(editor, text) {
  const cm = cmVon(editor);
  if (!cm) return;
  cm.dispatch(cm.state.replaceSelection(text), { userEvent: "input", scrollIntoView: true });
  cm.focus();
}

// src/einstellungen.ts
var import_obsidian3 = require("obsidian");

// src/emojis_en.ts
var EMOJI_GRUPPEN_EN = { "Glaube": "Faith", "Hinweise": "Pointers", "Zahlen": "Numbers", "Gesichter": "Faces", "Menschen": "People", "Herzen": "Hearts", "Natur": "Nature", "Alltag": "Everyday" };
var EMOJI_EN = {
  // Faith
  "\u{1F64F}": "Pray prayer thanks please hands",
  "\u271D\uFE0F": "Cross jesus christ faith",
  "\u{1F4D6}": "Bible book word read scripture verse",
  "\u{1F54A}\uFE0F": "Dove spirit holy peace",
  "\u{1F525}": "Fire flame burn revival passion",
  "\u2764\uFE0F": "Heart love red",
  "\u{1F451}": "Crown king reign kingdom",
  "\u{1F64C}": "Praise hands raised hallelujah worship joy",
  "\u26EA": "Church congregation service",
  "\u{1F33F}": "Branch plant growth green herb",
  "\u{1F35E}": "Bread communion provision food",
  "\u{1F377}": "Wine cup communion",
  "\u{1F411}": "Sheep lamb shepherd flock",
  "\u2693": "Anchor hope hold firm",
  "\u{1F305}": "Sunrise morning new beginning",
  "\u2728": "Sparkles shine glory wonder miracle",
  "\u{1F4A7}": "Drop water baptism tear",
  "\u{1F30A}": "Wave water storm sea ocean lake",
  "\u26F0\uFE0F": "Mountain summit peak height",
  "\u{1F308}": "Rainbow covenant promise",
  "\u{1F56F}\uFE0F": "Candle light silence",
  "\u{1F3BA}": "Trumpet call signal",
  "\u{1F5DD}\uFE0F": "Old_key key old secret access",
  "\u{1F6E1}\uFE0F": "Shield protection faith armor",
  "\u2694\uFE0F": "Swords battle sword spirit fight",
  "\u{1F33E}": "Grain harvest wheat seed",
  "\u{1F347}": "Grapes vine fruit",
  "\u{1F463}": "Footprints follow path steps",
  "\u{1F6AA}": "Door entrance open knock",
  "\u{1F48E}": "Gem treasure precious diamond",
  // Pointers
  "\u{1F4A5}": "Boom important key explosion bang",
  "\u26A1": "Lightning power fast energy attention bolt",
  "\u2757": "Exclamation important attention",
  "\u2753": "Question mark",
  "\u2705": "Check right done yes correct",
  "\u274C": "Wrong cross no error false",
  "\u26A0\uFE0F": "Warning caution attention",
  "\u{1F4A1}": "Idea bulb thought insight light",
  "\u{1F3AF}": "Target goal focus point bullseye",
  "\u{1F4CC}": "Pin remember note",
  "\u{1F449}": "Point_right pointing right finger hint",
  "\u{1F447}": "Point_down pointing down finger",
  "\u{1F440}": "Eyes see look watch",
  "\u{1F511}": "Key solution important",
  "\u2B50": "Star highlight important",
  "\u{1F9E0}": "Brain think mind",
  "\u{1F4AC}": "Speech_bubble quote talk say",
  "\u{1F3A4}": "Microphone testimony speak sermon",
  "\u{1F3AC}": "Clapper scene story film start action",
  "\u{1F914}": "Thinking wonder question hmm",
  "\u{1F4DD}": "Memo note write",
  "\u{1F50D}": "Magnifier search look closely",
  "\u{1F514}": "Bell reminder wake",
  "\u23F3": "Hourglass time wait patience",
  "\u{1F6AB}": "Forbidden stop no not",
  "\u27A1\uFE0F": "Arrow_right arrow right next",
  "\u2B06\uFE0F": "Arrow_up arrow up",
  "\u2B07\uFE0F": "Arrow_down arrow down",
  "\u{1F501}": "Repeat again loop",
  "\u{1F3C1}": "Finish_flag finish end goal",
  // Numbers
  "1\uFE0F\u20E3": "One 1 first point",
  "2\uFE0F\u20E3": "Two 2 second",
  "3\uFE0F\u20E3": "Three 3 third",
  "4\uFE0F\u20E3": "Four 4 fourth",
  "5\uFE0F\u20E3": "Five 5 fifth",
  "6\uFE0F\u20E3": "Six 6",
  "7\uFE0F\u20E3": "Seven 7",
  "8\uFE0F\u20E3": "Eight 8",
  "9\uFE0F\u20E3": "Nine 9",
  "\u{1F51F}": "Ten 10",
  "0\uFE0F\u20E3": "Zero 0",
  "#\uFE0F\u20E3": "Hash number",
  "\u2795": "Plus add more",
  "\u2796": "Minus less",
  "\u2716\uFE0F": "Times multiply",
  "\u2797": "Divide divided",
  "\u{1F4AF}": "Hundred full percent",
  "\u{1F170}\uFE0F": "Letter_A letter a",
  "\u{1F171}\uFE0F": "Letter_B letter b",
  "\u{1F522}": "Numbers digits",
  // Faces
  "\u{1F600}": "Grin happy joy laugh",
  "\u{1F60A}": "Smile friendly glad",
  "\u{1F602}": "Tears_of_joy tears laugh funny",
  "\u{1F923}": "Rolling_laugh rolling laugh funny",
  "\u{1F642}": "Slight_smile smile ok",
  "\u{1F609}": "Wink",
  "\u{1F60D}": "In_love heart eyes excited",
  "\u{1F970}": "Loved hearts warm",
  "\u{1F607}": "Angel holy innocent",
  "\u{1F60E}": "Cool sunglasses",
  "\u{1F929}": "Starstruck amazed wow stars",
  "\u{1F979}": "Moved grateful tears touched",
  "\u{1F622}": "Sad cry tear",
  "\u{1F62D}": "Sobbing cry very sad",
  "\u{1F62E}": "Surprised amazed oh",
  "\u{1F633}": "Flushed embarrassed caught red",
  "\u{1F614}": "Pensive downcast sad",
  "\u{1F624}": "Huffing defiant anger",
  "\u{1F621}": "Angry rage anger",
  "\u{1F631}": "Shock fear scared scream",
  "\u{1F92F}": "Mind_blown head explode overwhelmed wow",
  "\u{1F634}": "Tired sleep",
  "\u{1F917}": "Hug warm hugging",
  "\u{1FAE3}": "Peeking hide fear look",
  "\u{1F644}": "Eye_roll annoyed",
  "\u{1F62C}": "Grimace teeth awkward",
  "\u{1F973}": "Party celebrate joy",
  "\u{1F928}": "Skeptical doubt",
  "\u{1F60C}": "Relieved calm peace",
  "\u{1FAE0}": "Melting overwhelmed",
  // People
  "\u{1F44D}": "Thumbs_up thumb up good yes",
  "\u{1F44E}": "Thumbs_down thumb down bad no",
  "\u{1F44F}": "Clap applause bravo",
  "\u{1F91D}": "Handshake hands agreement covenant",
  "\u{1F4AA}": "Strong strength muscle",
  "\u{1FAF6}": "Heart_hands love",
  "\u270B": "Hand stop halt",
  "\u{1F932}": "Open_hands hands open receive give",
  "\u261D\uFE0F": "Finger_up finger up one god attention",
  "\u270C\uFE0F": "Peace victory two",
  "\u{1F91E}": "Fingers_crossed fingers crossed hope",
  "\u{1F44B}": "Waving hello goodbye wave",
  "\u{1FAF5}": "You pointing",
  "\u{1F9CE}": "Kneel pray humility",
  "\u{1F6B6}": "Walk walking go",
  "\u{1F3C3}": "Run running hurry",
  "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}": "Family parents child",
  "\u{1F476}": "Baby child newborn",
  "\u{1F466}": "Boy son child",
  "\u{1F467}": "Girl daughter child",
  "\u{1F468}": "Man father",
  "\u{1F469}": "Woman mother",
  "\u{1F474}": "Old_man man old grandpa",
  "\u{1F475}": "Old_woman woman old grandma",
  "\u{1F9D1}\u200D\u{1F91D}\u200D\u{1F9D1}": "Two_people people two community friends",
  "\u{1F465}": "Group people crowd",
  "\u{1F5E3}\uFE0F": "Speaking talk voice proclaim",
  "\u{1F442}": "Ear hear listen",
  "\u{1F441}\uFE0F": "Eye see",
  "\u{1FAC2}": "Embrace hug comfort closeness",
  // Hearts
  "\u{1F9E1}": "Orange_heart heart orange",
  "\u{1F49B}": "Yellow_heart heart yellow",
  "\u{1F49A}": "Green_heart heart green",
  "\u{1F499}": "Blue_heart heart blue",
  "\u{1F49C}": "Purple_heart heart purple",
  "\u{1F90D}": "White_heart heart white pure",
  "\u{1F5A4}": "Black_heart heart black",
  "\u{1F90E}": "Brown_heart heart brown",
  "\u{1F494}": "Broken_heart heart broken pain hurt",
  "\u2764\uFE0F\u200D\u{1F525}": "Heart_on_fire heart burning passion fire",
  "\u2764\uFE0F\u200D\u{1FA79}": "Mending_heart heart healing heal bandage",
  "\u{1F495}": "Two_hearts hearts heart love",
  "\u{1F496}": "Sparkling_heart heart sparkle love",
  "\u{1F49D}": "Heart_gift heart gift love",
  // Nature
  "\u2600\uFE0F": "Sun light day warm",
  "\u{1F319}": "Moon night",
  "\u{1F31F}": "Glowing_star star glow shine",
  "\u2601\uFE0F": "Cloud sky",
  "\u{1F327}\uFE0F": "Rain cloud",
  "\u26C8\uFE0F": "Thunderstorm storm lightning",
  "\u2744\uFE0F": "Snow cold winter",
  "\u{1F32A}\uFE0F": "Tornado storm wind chaos",
  "\u{1F30D}": "Earth world globe",
  "\u{1F331}": "Seedling seed growth beginning sprout",
  "\u{1F333}": "Tree roots strong",
  "\u{1F33B}": "Sunflower flower",
  "\u{1F339}": "Rose flower love",
  "\u{1F342}": "Autumn leaves fall fading",
  "\u{1F34E}": "Apple fruit",
  "\u{1F41F}": "Fish",
  "\u{1F981}": "Lion judah strong courage",
  "\u{1F985}": "Eagle wings soar",
  "\u{1F41D}": "Bee diligence honey",
  "\u{1F41C}": "Ant diligence small",
  "\u{1F40D}": "Snake serpent temptation enemy",
  "\u{1F577}\uFE0F": "Spider web",
  "\u{1F434}": "Horse",
  "\u{1F42A}": "Camel desert needle",
  "\u{1FAA8}": "Rock stone foundation",
  "\u{1F3DC}\uFE0F": "Desert dry lonely wilderness",
  "\u{1F3DD}\uFE0F": "Island",
  "\u{1F30B}": "Volcano eruption",
  "\u{1F304}": "Sunrise_mountains sunrise mountains morning",
  // Everyday
  "\u{1F3E0}": "House home",
  "\u{1F3D7}\uFE0F": "Construction build building",
  "\u{1F697}": "Car drive",
  "\u2708\uFE0F": "Airplane travel fly plane",
  "\u{1F680}": "Rocket launch breakthrough fast",
  "\u26F5": "Boat sail ship lake",
  "\u{1F6A6}": "Traffic_light stop wait",
  "\u23F0": "Alarm_clock clock time wake",
  "\u{1F4C5}": "Calendar date appointment",
  "\u{1F4F1}": "Phone mobile",
  "\u{1F4BB}": "Laptop computer work",
  "\u{1F4DA}": "Books learn read study",
  "\u270F\uFE0F": "Pencil write pen",
  "\u{1F381}": "Gift present grace",
  "\u{1F389}": "Celebration party confetti",
  "\u{1F3B5}": "Music note song",
  "\u{1F3B8}": "Guitar music worship",
  "\u{1F3C6}": "Trophy victory winner",
  "\u26BD": "Soccer football sport",
  "\u{1F4B6}": "Euro money finance",
  "\u{1F4B0}": "Money_bag money wealth",
  "\u{1F9EE}": "Abacus count calculate",
  "\u2696\uFE0F": "Scales justice judgment",
  "\u{1F528}": "Hammer build work",
  "\u{1F9F1}": "Brick wall build",
  "\u{1FA9C}": "Ladder climb steps",
  "\u{1F9ED}": "Compass direction guidance",
  "\u{1F5FA}\uFE0F": "Map way plan",
  "\u{1F526}": "Flashlight light dark",
  "\u{1F9E9}": "Puzzle piece together"
};

// src/emojis.ts
var ROH = [
  {
    name: "Glaube",
    liste: [
      "\u{1F64F} Beten gebet danke bitte h\xE4nde",
      "\u271D\uFE0F Kreuz jesus christus glaube",
      "\u{1F4D6} Bibel buch wort lesen bibelstelle",
      "\u{1F54A}\uFE0F Taube geist heiliger frieden",
      "\u{1F525} Feuer flamme brennen erweckung leidenschaft",
      "\u2764\uFE0F Herz liebe rot",
      "\u{1F451} Krone k\xF6nig herrschaft reich",
      "\u{1F64C} Lobpreis h\xE4nde erhoben halleluja jubel",
      "\u26EA Kirche gemeinde gottesdienst",
      "\u{1F33F} Zweig pflanze wachstum gr\xFCn",
      "\u{1F35E} Brot abendmahl versorgung essen",
      "\u{1F377} Wein kelch abendmahl",
      "\u{1F411} Schaf lamm hirte herde",
      "\u2693 Anker hoffnung halt fest",
      "\u{1F305} Sonnenaufgang morgen neu anfang",
      "\u2728 Funkeln glanz herrlichkeit wunder",
      "\u{1F4A7} Tropfen wasser taufe tr\xE4ne",
      "\u{1F30A} Welle wasser sturm meer see",
      "\u26F0\uFE0F Berg gipfel h\xF6he",
      "\u{1F308} Regenbogen bund verhei\xDFung",
      "\u{1F56F}\uFE0F Kerze licht stille",
      "\u{1F3BA} Posaune trompete ruf signal",
      "\u{1F5DD}\uFE0F Alter_Schl\xFCssel schl\xFCssel alt geheimnis zugang",
      "\u{1F6E1}\uFE0F Schild schutz glaube r\xFCstung",
      "\u2694\uFE0F Schwerter kampf schwert geist",
      "\u{1F33E} \xC4hre ernte weizen saat",
      "\u{1F347} Trauben weinstock frucht",
      "\u{1F463} Fu\xDFspuren nachfolge weg schritte",
      "\u{1F6AA} T\xFCr eingang offen anklopfen",
      "\u{1F48E} Edelstein schatz wertvoll diamant"
    ]
  },
  {
    name: "Hinweise",
    liste: [
      "\u{1F4A5} Knall wichtig kernsatz explosion boom",
      "\u26A1 Blitz kraft schnell energie achtung",
      "\u2757 Ausrufezeichen wichtig achtung",
      "\u2753 Fragezeichen frage",
      "\u2705 Haken richtig erledigt ja",
      "\u274C Falsch kreuz falsch nein fehler",
      "\u26A0\uFE0F Warnung achtung vorsicht",
      "\u{1F4A1} Idee gl\xFChbirne gedanke erkenntnis licht",
      "\u{1F3AF} Ziel treffer fokus punkt",
      "\u{1F4CC} Pinnnadel merken festhalten",
      "\u{1F449} Zeigefinger_rechts zeigen rechts hinweis finger",
      "\u{1F447} Zeigefinger_unten zeigen unten finger",
      "\u{1F440} Augen sehen blick schauen",
      "\u{1F511} Schl\xFCssel l\xF6sung wichtig",
      "\u2B50 Stern highlight wichtig",
      "\u{1F9E0} Gehirn denken verstand",
      "\u{1F4AC} Sprechblase zitat reden sagen",
      "\u{1F3A4} Mikrofon zeugnis reden predigt",
      "\u{1F3AC} Klappe szene geschichte film start",
      "\u{1F914} Nachdenken \xFCberlegen frage hmm",
      "\u{1F4DD} Notiz schreiben aufschreiben",
      "\u{1F50D} Lupe suchen genau hinsehen",
      "\u{1F514} Glocke erinnerung aufwachen",
      "\u23F3 Sanduhr zeit warten geduld",
      "\u{1F6AB} Verboten stopp nein nicht",
      "\u27A1\uFE0F Pfeil_rechts pfeil rechts weiter",
      "\u2B06\uFE0F Pfeil_hoch pfeil hoch oben",
      "\u2B07\uFE0F Pfeil_runter pfeil runter unten",
      "\u{1F501} Wiederholen nochmal kreis",
      "\u{1F3C1} Zielflagge ziel ende schluss"
    ]
  },
  {
    name: "Zahlen",
    liste: [
      "1\uFE0F\u20E3 Eins 1 erstens punkt",
      "2\uFE0F\u20E3 Zwei 2 zweitens",
      "3\uFE0F\u20E3 Drei 3 drittens",
      "4\uFE0F\u20E3 Vier 4 viertens",
      "5\uFE0F\u20E3 F\xFCnf 5 f\xFCnftens",
      "6\uFE0F\u20E3 Sechs 6",
      "7\uFE0F\u20E3 Sieben 7",
      "8\uFE0F\u20E3 Acht 8",
      "9\uFE0F\u20E3 Neun 9",
      "\u{1F51F} Zehn 10",
      "0\uFE0F\u20E3 Null 0",
      "#\uFE0F\u20E3 Raute nummer",
      "\u2795 Plus dazu mehr",
      "\u2796 Minus weniger",
      "\u2716\uFE0F Mal multiplizieren",
      "\u2797 Geteilt teilen",
      "\u{1F4AF} Hundert voll ganz prozent",
      "\u{1F170}\uFE0F Buchstabe_A buchstabe a",
      "\u{1F171}\uFE0F Buchstabe_B buchstabe b",
      "\u{1F522} Zahlen ziffern"
    ]
  },
  {
    name: "Gesichter",
    liste: [
      "\u{1F600} Lachen fr\xF6hlich freude",
      "\u{1F60A} L\xE4cheln freundlich froh",
      "\u{1F602} Freudentr\xE4nen tr\xE4nen lachen lustig",
      "\u{1F923} Lachanfall kringeln lachen lustig",
      "\u{1F642} Leichtes_L\xE4cheln l\xE4cheln ok",
      "\u{1F609} Zwinkern",
      "\u{1F60D} Verliebt herzaugen begeistert",
      "\u{1F970} Geliebt herzen warm",
      "\u{1F607} Engel heilig unschuldig",
      "\u{1F60E} Cool sonnenbrille",
      "\u{1F929} Begeistert staunen wow sterne",
      "\u{1F979} Ger\xFChrt dankbar tr\xE4nen",
      "\u{1F622} Traurig weinen tr\xE4ne",
      "\u{1F62D} Heulen weinen sehr traurig",
      "\u{1F62E} Staunen \xFCberrascht oh",
      "\u{1F633} Verlegen ertappt rot",
      "\u{1F614} Bedr\xFCckt nachdenklich traurig",
      "\u{1F624} Trotzig schnauben \xE4rger",
      "\u{1F621} W\xFCtend zorn \xE4rger",
      "\u{1F631} Schock angst erschrocken",
      "\u{1F92F} Kopf_platzt kopf platzen \xFCberw\xE4ltigt wow",
      "\u{1F634} M\xFCde schlafen",
      "\u{1F917} Umarmen herzlich",
      "\u{1FAE3} Verstecken angst schauen",
      "\u{1F644} Augenrollen genervt",
      "\u{1F62C} Z\xE4hne unangenehm peinlich",
      "\u{1F973} Feiern party freude",
      "\u{1F928} Skeptisch zweifel",
      "\u{1F60C} Erleichtert ruhe frieden",
      "\u{1FAE0} Schmelzen \xFCberfordert"
    ]
  },
  {
    name: "Menschen",
    liste: [
      "\u{1F44D} Daumen_hoch daumen hoch gut ja",
      "\u{1F44E} Daumen_runter daumen runter schlecht nein",
      "\u{1F44F} Klatschen applaus bravo",
      "\u{1F91D} Handschlag h\xE4nde sch\xFCtteln einigung bund",
      "\u{1F4AA} Stark kraft muskel",
      "\u{1FAF6} Herzh\xE4nde liebe",
      "\u270B Hand stopp halt",
      "\u{1F932} Offene_H\xE4nde h\xE4nde offen empfangen geben",
      "\u261D\uFE0F Finger_hoch finger hoch eins gott achtung",
      "\u270C\uFE0F Frieden sieg zwei",
      "\u{1F91E} Daumen_dr\xFCcken daumen dr\xFCcken hoffen",
      "\u{1F44B} Winken hallo tsch\xFCss",
      "\u{1FAF5} Du zeigen dich",
      "\u{1F9CE} Knien beten demut",
      "\u{1F6B6} Gehen laufen weg",
      "\u{1F3C3} Rennen laufen eile",
      "\u{1F468}\u200D\u{1F469}\u200D\u{1F467} Familie eltern kind",
      "\u{1F476} Baby kind neugeboren",
      "\u{1F466} Junge sohn kind",
      "\u{1F467} M\xE4dchen tochter kind",
      "\u{1F468} Mann vater",
      "\u{1F469} Frau mutter",
      "\u{1F474} Alter_Mann mann alt opa",
      "\u{1F475} Alte_Frau frau alt oma",
      "\u{1F9D1}\u200D\u{1F91D}\u200D\u{1F9D1} Zwei_Menschen menschen zwei gemeinschaft freunde",
      "\u{1F465} Gruppe menschen leute",
      "\u{1F5E3}\uFE0F Sprechen reden stimme verk\xFCnden",
      "\u{1F442} Ohr h\xF6ren zuh\xF6ren",
      "\u{1F441}\uFE0F Auge sehen",
      "\u{1FAC2} Umarmung trost n\xE4he"
    ]
  },
  {
    name: "Herzen",
    liste: [
      "\u2764\uFE0F Herz rot liebe",
      "\u{1F9E1} Herz_orange herz orange",
      "\u{1F49B} Herz_gelb herz gelb",
      "\u{1F49A} Herz_gr\xFCn herz gr\xFCn",
      "\u{1F499} Herz_blau herz blau",
      "\u{1F49C} Herz_lila herz lila",
      "\u{1F90D} Herz_wei\xDF herz wei\xDF rein",
      "\u{1F5A4} Herz_schwarz herz schwarz",
      "\u{1F90E} Herz_braun herz braun",
      "\u{1F494} Gebrochenes_Herz herz gebrochen schmerz verletzt",
      "\u2764\uFE0F\u200D\u{1F525} Brennendes_Herz herz brennen leidenschaft feuer",
      "\u2764\uFE0F\u200D\u{1FA79} Heilendes_Herz herz heilen heilung verbunden",
      "\u{1F495} Zwei_Herzen herzen herz liebe",
      "\u{1F496} Funkelndes_Herz herz funkeln liebe",
      "\u{1F49D} Herz_als_Geschenk herz geschenk liebe"
    ]
  },
  {
    name: "Natur",
    liste: [
      "\u2600\uFE0F Sonne licht tag warm",
      "\u{1F319} Mond nacht",
      "\u2B50 Stern",
      "\u{1F31F} Leuchtender_Stern stern leuchten glanz",
      "\u2601\uFE0F Wolke himmel",
      "\u{1F327}\uFE0F Regen wolke",
      "\u26C8\uFE0F Gewitter sturm blitz",
      "\u2744\uFE0F Schnee kalt winter",
      "\u{1F32A}\uFE0F Wirbelsturm sturm wind chaos",
      "\u{1F30D} Erde welt globus",
      "\u{1F331} Keim saat wachstum anfang",
      "\u{1F333} Baum wurzeln stark",
      "\u{1F33B} Sonnenblume blume",
      "\u{1F339} Rose blume liebe",
      "\u{1F342} Herbst bl\xE4tter vergehen",
      "\u{1F34E} Apfel frucht",
      "\u{1F41F} Fisch fische",
      "\u{1F981} L\xF6we juda stark mut",
      "\u{1F985} Adler fl\xFCgel aufsteigen",
      "\u{1F41D} Biene flei\xDF honig",
      "\u{1F41C} Ameise flei\xDF klein",
      "\u{1F40D} Schlange versuchung feind",
      "\u{1F577}\uFE0F Spinne netz",
      "\u{1F434} Pferd",
      "\u{1F42A} Kamel w\xFCste nadel\xF6hr",
      "\u{1FAA8} Fels stein fundament",
      "\u{1F3DC}\uFE0F W\xFCste trocken einsam",
      "\u{1F3DD}\uFE0F Insel",
      "\u{1F30B} Vulkan ausbruch",
      "\u{1F304} Sonnenaufgang berge morgen"
    ]
  },
  {
    name: "Alltag",
    liste: [
      "\u{1F3E0} Haus zuhause heim",
      "\u{1F3D7}\uFE0F Baustelle bauen aufbau",
      "\u{1F697} Auto fahren",
      "\u2708\uFE0F Flugzeug reise fliegen",
      "\u{1F680} Rakete start durchbruch schnell",
      "\u26F5 Boot segeln schiff see",
      "\u{1F6A6} Ampel stopp warten",
      "\u23F0 Wecker zeit aufwachen",
      "\u{1F4C5} Kalender datum termin",
      "\u{1F4F1} Handy telefon",
      "\u{1F4BB} Laptop computer arbeit",
      "\u{1F4DA} B\xFCcher lernen lesen",
      "\u270F\uFE0F Stift schreiben",
      "\u{1F381} Geschenk gabe gnade",
      "\u{1F389} Feier party konfetti",
      "\u{1F3B5} Musik note lied",
      "\u{1F3B8} Gitarre musik lobpreis",
      "\u{1F3C6} Pokal sieg gewinner",
      "\u26BD Fu\xDFball sport",
      "\u{1F4B6} Euro geld finanzen",
      "\u{1F4B0} Geldsack geld reichtum",
      "\u{1F9EE} Rechnen z\xE4hlen abakus",
      "\u2696\uFE0F Waage gerechtigkeit gericht",
      "\u{1F528} Hammer bauen arbeit",
      "\u{1F9F1} Ziegel mauer bauen",
      "\u{1FA9C} Leiter aufstieg stufen",
      "\u{1F9ED} Kompass richtung f\xFChrung",
      "\u{1F5FA}\uFE0F Karte weg plan",
      "\u{1F526} Taschenlampe licht dunkel",
      "\u{1F9E9} Puzzle teil zusammen"
    ]
  }
];
function vereinfache(s) {
  return s.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss");
}
var EMOJI_GRUPPEN = ROH.map((g) => ({
  name: g.name,
  emojis: g.liste.map((eintrag) => {
    const k = eintrag.indexOf(" ");
    const z = eintrag.slice(0, k);
    const worte = eintrag.slice(k + 1);
    const en = EMOJI_EN[z] ?? "";
    return {
      z,
      name: worte.split(" ")[0].replace(/_/g, " "),
      nameEn: en.split(" ")[0].replace(/_/g, " "),
      suche: vereinfache([worte, g.name, en, EMOJI_GRUPPEN_EN[g.name] ?? ""].join(" ").replace(/_/g, " "))
    };
  })
}));
var NACH_ZEICHEN = /* @__PURE__ */ new Map();
for (const g of EMOJI_GRUPPEN) for (const e of g.emojis) if (!NACH_ZEICHEN.has(e.z)) NACH_ZEICHEN.set(e.z, e);
function emojiName(z) {
  const e = NACH_ZEICHEN.get(z);
  if (!e) return z;
  return istDeutsch() ? e.name : e.nameEn || e.name;
}
function gruppenName(name) {
  return istDeutsch() ? name : EMOJI_GRUPPEN_EN[name] ?? name;
}
function sucheEmojis(frage, eigene = []) {
  const teile = vereinfache(frage).split(/\s+/).filter(Boolean);
  if (!teile.length) return [];
  const vorn = [];
  const hinten = [];
  const gesehen = /* @__PURE__ */ new Set();
  const roh = frage.trim();
  for (const z of eigene) {
    if (z === roh && !gesehen.has(z)) {
      gesehen.add(z);
      vorn.push(z);
    }
  }
  for (const g of EMOJI_GRUPPEN) {
    for (const e of g.emojis) {
      if (gesehen.has(e.z)) continue;
      if (e.z === roh) {
        gesehen.add(e.z);
        vorn.push(e.z);
        continue;
      }
      const worte = e.suche.split(" ");
      if (!teile.every((t2) => worte.some((w) => w.includes(t2)))) continue;
      gesehen.add(e.z);
      if (teile.every((t2) => worte.some((w) => w.startsWith(t2)))) vorn.push(e.z);
      else hinten.push(e.z);
    }
  }
  return [...vorn, ...hinten];
}
var EMOJI_START = ["\u{1F4A5}", "\u26A1", "\u{1F4D6}", "\u{1F64F}", "\u{1F525}", "\u{1F3AC}", "\u{1F35E}", "\u{1F30A}", "\u{1F440}", "\u{1F3A4}", "\u{1F914}", "\u{1F54A}\uFE0F"];
function zerlege(text) {
  const out = [];
  const Seg = Intl.Segmenter;
  const teile = Seg ? [...new Seg("de", { granularity: "grapheme" }).segment(text)].map((s) => s.segment) : text.split(/\s+/);
  for (const t2 of teile) {
    const s = t2.trim();
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}

// src/einstellungen.ts
var schriftStandard = () => [
  { name: t("Rot"), farbe: "#fc1233" },
  { name: t("Orange"), farbe: "#fb5f2c" },
  { name: t("Gelb"), farbe: "#e59e25" },
  { name: t("Gr\xFCn"), farbe: "#18a841" },
  { name: t("T\xFCrkis"), farbe: "#1aa9b2" },
  { name: t("Blau"), farbe: "#2f6fe4" },
  { name: t("Lila"), farbe: "#b629d4" },
  { name: t("Pink"), farbe: "#e5338f" },
  { name: t("Braun"), farbe: "#8a5a2b" },
  { name: t("Grau"), farbe: "#5a5a5a" }
];
var markerStandard = () => [
  { name: t("Gr\xFCn"), farbe: "#4ade8066" },
  { name: t("T\xFCrkis"), farbe: "#22d3ee66" },
  { name: t("Blau"), farbe: "#60a5fa66" },
  { name: t("Lila"), farbe: "#c084fc66" },
  { name: t("Rosa"), farbe: "#f472b666" },
  { name: t("Orange"), farbe: "#fb923c66" },
  { name: t("Rot"), farbe: "#f8717166" }
];
var standard = () => ({
  schriftfarben: schriftStandard(),
  markerfarben: markerStandard(),
  letzteSchrift: "#fc1233",
  letzterMarker: "",
  leisteAmHandy: false,
  farbenAnpassen: true,
  bearbeitenWieEvernote: true,
  importOrdner: "Evernote Import",
  emojiZuletzt: EMOJI_START,
  emojiEigene: ""
});
function sauber(liste, ersatz) {
  if (!Array.isArray(liste)) return ersatz();
  const out = [];
  for (const e of liste) {
    const f = e && typeof e.farbe === "string" ? normFarbe(e.farbe) : null;
    if (f && f.startsWith("#")) out.push({ name: typeof e.name === "string" && e.name.trim() ? e.name.trim() : f, farbe: f });
  }
  return out.length ? out : ersatz();
}
function leseEinstellungen(roh) {
  const r = roh && typeof roh === "object" ? roh : {};
  const STANDARD = standard();
  const e = {
    schriftfarben: sauber(r.schriftfarben, schriftStandard),
    markerfarben: sauber(r.markerfarben, markerStandard),
    letzteSchrift: typeof r.letzteSchrift === "string" ? r.letzteSchrift : STANDARD.letzteSchrift,
    letzterMarker: typeof r.letzterMarker === "string" ? r.letzterMarker : "",
    leisteAmHandy: r.leisteAmHandy === true,
    farbenAnpassen: r.farbenAnpassen !== false,
    bearbeitenWieEvernote: r.bearbeitenWieEvernote !== false,
    importOrdner: typeof r.importOrdner === "string" && r.importOrdner.trim() ? r.importOrdner.trim() : STANDARD.importOrdner,
    emojiZuletzt: Array.isArray(r.emojiZuletzt) && r.emojiZuletzt.length ? r.emojiZuletzt.filter((x) => typeof x === "string" && x.length > 0 && x.length < 30).slice(0, 12) : [...EMOJI_START],
    emojiEigene: typeof r.emojiEigene === "string" ? r.emojiEigene.slice(0, 2e3) : ""
  };
  if (!e.schriftfarben.some((f) => f.farbe === e.letzteSchrift)) e.letzteSchrift = e.schriftfarben[0].farbe;
  if (e.letzterMarker !== "" && !e.markerfarben.some((f) => f.farbe === e.letzterMarker)) e.letzterMarker = "";
  return e;
}
var EinstellungsSeite = class extends import_obsidian3.PluginSettingTab {
  // was gerade auf den zweiten Klick wartet
  constructor(app, plugin) {
    super(app, plugin);
    this.frage = "";
    this.plugin = plugin;
  }
  hide() {
    this.frage = "";
  }
  display() {
    const el = this.containerEl;
    el.empty();
    const p = this.plugin;
    const speichern = async () => {
      await p.speichern();
    };
    this.palette(el, t("Schriftfarben"), t("Diese Farben zeigt der Knopf \u201ESchriftfarbe\u201C. \xC4ndere Name oder Farbe, l\xF6sche eine Farbe oder f\xFCge eine hinzu."), p.einstellungen.schriftfarben, schriftStandard, false);
    this.palette(el, t("Textmarker"), t("Der erste Marker ist immer der gelbe Standard-Marker von Obsidian. Diese Farben kommen dazu."), p.einstellungen.markerfarben, markerStandard, true);
    new import_obsidian3.Setting(el).setName(t("Emojis")).setHeading();
    new import_obsidian3.Setting(el).setName(t("Eigene Emojis")).setDesc(t("Diese Emojis stehen im Men\xFC \u201EEinf\xFCgen\u201C ganz oben unter \u201EMeine\u201C. Einfach hintereinander eintippen oder einf\xFCgen.")).addTextArea((t2) => {
      t2.setPlaceholder(t("zum Beispiel \u{1F4A5} \u26A1 \u{1F4D6}")).setValue(p.einstellungen.emojiEigene).onChange(async (v) => {
        p.einstellungen.emojiEigene = zerlege(v).join(" ");
        await speichern();
      });
      t2.inputEl.rows = 2;
    });
    new import_obsidian3.Setting(el).setName(t("Anzeige")).setHeading();
    new import_obsidian3.Setting(el).setName(t("Farben gut lesbar machen")).setDesc(t("Passt zu helle oder zu dunkle Schriftfarben in der Anzeige an das helle oder dunkle Design an. Die Notiz selbst bleibt unver\xE4ndert.")).addToggle(
      (t2) => t2.setValue(p.einstellungen.farbenAnpassen).onChange(async (v) => {
        p.einstellungen.farbenAnpassen = v;
        await speichern();
      })
    );
    new import_obsidian3.Setting(el).setName(t("Farbigen Text wie in Evernote bearbeiten")).setDesc(t("An: Der Code der Formatierung bleibt beim Schreiben versteckt. Aus: Obsidian zeigt farbige Stellen als festen Block und blendet beim Hineinklicken den Code ein.")).addToggle(
      (t2) => t2.setValue(p.einstellungen.bearbeitenWieEvernote).onChange(async (v) => {
        p.einstellungen.bearbeitenWieEvernote = v;
        await speichern();
      })
    );
    new import_obsidian3.Setting(el).setName(t("iPhone")).setHeading();
    new import_obsidian3.Setting(el).setName(t("Kn\xF6pfe in die Leiste \xFCber der Tastatur legen")).setDesc(t("Tr\xE4gt die Kn\xF6pfe dieser Leiste in Obsidians eigene Leiste \xFCber der Handy-Tastatur ein. \xC4ndern kannst du das sp\xE4ter unter Einstellungen \u2192 Werkzeugleiste.")).addButton(
      (b) => b.setButtonText(t("Jetzt eintragen")).onClick(() => {
        new import_obsidian3.Notice(p.handyLeisteEinrichten() ? t("Die Kn\xF6pfe sind eingetragen.") : t("Das hat nicht geklappt. Bitte die Kn\xF6pfe unter Einstellungen \u2192 Werkzeugleiste von Hand hinzuf\xFCgen."));
      })
    );
    new import_obsidian3.Setting(el).setName(t("Eigene Leiste auch auf dem iPhone oben zeigen")).setDesc(t("Normal aus: Auf dem iPhone nutzt du die Leiste \xFCber der Tastatur. Sie verdeckt keinen Text.")).addToggle(
      (t2) => t2.setValue(p.einstellungen.leisteAmHandy).onChange(async (v) => {
        p.einstellungen.leisteAmHandy = v;
        await speichern();
      })
    );
    new import_obsidian3.Setting(el).setName(t("Evernote")).setHeading();
    new import_obsidian3.Setting(el).setName(t("Evernote-Datei importieren")).setDesc(t("Liest eine ENEX-Datei aus Evernote und beh\xE4lt Farben, Marker, gro\xDFe Schrift und Unterstreichung. Bestehende Notizen werden nie \xFCberschrieben.")).addButton((b) => b.setButtonText(t("Datei w\xE4hlen \u2026")).onClick(() => p.importOeffnen()));
  }
  palette(el, titel, hilfe, liste, standard2, alpha) {
    const p = this.plugin;
    new import_obsidian3.Setting(el).setName(titel).setDesc(hilfe).setHeading();
    liste.forEach((f, i) => {
      const s = new import_obsidian3.Setting(el);
      s.settingEl.addClass("evl-farbzeile");
      s.addColorPicker(
        (c) => c.setValue(f.farbe.slice(0, 7)).onChange(async (v) => {
          f.farbe = alpha ? v.toLowerCase() + "66" : v.toLowerCase();
          await p.speichern();
        })
      );
      s.addText((t2) => {
        t2.setPlaceholder(t("Name")).setValue(f.name).onChange(async (v) => {
          f.name = v.trim() || f.farbe;
          await p.speichern();
        });
        t2.inputEl.setAttr("aria-label", t("Name der Farbe"));
      });
      const id = titel + ":" + i;
      if (liste.length > 1) {
        s.addButton((b) => {
          b.setButtonText(this.frage === id ? t("Wirklich l\xF6schen") : t("L\xF6schen")).onClick(async () => {
            if (this.frage !== id) {
              this.frage = id;
              this.display();
              return;
            }
            this.frage = "";
            liste.splice(i, 1);
            await p.speichern();
            this.display();
          });
          if (this.frage === id) b.setWarning();
        });
      }
    });
    new import_obsidian3.Setting(el).addButton(
      (b) => b.setButtonText(t("Farbe hinzuf\xFCgen")).onClick(async () => {
        liste.push({ name: t("Neue Farbe"), farbe: alpha ? "#facc1566" : "#0ea5e9" });
        await p.speichern();
        this.display();
      })
    ).addButton((b) => {
      const id = titel + ":standard";
      b.setButtonText(this.frage === id ? t("Wirklich zur\xFCcksetzen") : t("Auf Standard zur\xFCcksetzen")).onClick(async () => {
        if (this.frage !== id) {
          this.frage = id;
          this.display();
          return;
        }
        this.frage = "";
        liste.splice(0, liste.length, ...standard2());
        await p.speichern();
        this.display();
      });
      if (this.frage === id) b.setWarning();
    });
  }
};

// src/importfenster.ts
var import_obsidian4 = require("obsidian");

// src/enex.ts
function xmlText(s) {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}
function feld(block, name) {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(block);
  return m ? xmlText(m[1].trim()) : "";
}
function datum(s) {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(s);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
  return isNaN(d.getTime()) ? null : d;
}
function* leseEnex(xml) {
  let i = 0;
  for (; ; ) {
    const a = xml.indexOf("<note>", i);
    if (a < 0) return;
    const b = xml.indexOf("</note>", a);
    if (b < 0) return;
    const block = xml.slice(a, b);
    i = b + 7;
    const ic = block.indexOf("<content>");
    const ec = block.indexOf("</content>");
    let enml = "";
    if (ic >= 0 && ec > ic) {
      const roh = block.slice(ic + 9, ec);
      const teile = [...roh.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)].map((m) => m[1]);
      enml = teile.length ? teile.join("") : xmlText(roh);
    }
    const kopf = (ic >= 0 ? block.slice(0, ic) : block) + (ec >= 0 ? block.slice(ec) : "");
    const anhaenge = [];
    for (const r of kopf.matchAll(/<resource>([\s\S]*?)<\/resource>/g)) {
      const d = /<data[^>]*>([\s\S]*?)<\/data>/.exec(r[1]);
      if (!d) continue;
      anhaenge.push({ base64: d[1].replace(/\s+/g, ""), mime: feld(r[1], "mime"), name: feld(r[1], "file-name") });
    }
    const ohneAnhang = kopf.replace(/<resource>[\s\S]*?<\/resource>/g, "");
    yield {
      titel: feld(ohneAnhang, "title"),
      erstellt: datum(feld(ohneAnhang, "created")),
      geaendert: datum(feld(ohneAnhang, "updated")),
      tags: [...ohneAnhang.matchAll(/<tag>([\s\S]*?)<\/tag>/g)].map((m) => xmlText(m[1].trim())).filter(Boolean),
      quelle: feld(ohneAnhang, "source-url"),
      enml,
      anhaenge
    };
  }
}
var BLOCK2 = /* @__PURE__ */ new Set(["div", "p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "table", "hr", "pre", "en-note", "body", "section", "article", "header", "footer"]);
function farbton(c) {
  const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = (g - b) / d % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
}
var EN_MARKER = { yellow: 55, green: 140, blue: 215, purple: 275, pink: 330, red: 0, orange: 28 };
function naechsterMarker(ton, marker) {
  let best = "";
  let abstand = Math.min(Math.abs(ton - 55), 360 - Math.abs(ton - 55));
  for (const m of marker) {
    const rgb = hexZuRgb(m);
    if (!rgb) continue;
    const h = farbton(rgb).h;
    const d = Math.min(Math.abs(ton - h), 360 - Math.abs(ton - h));
    if (d < abstand) {
      abstand = d;
      best = m;
    }
  }
  return best;
}
function stilAttrs(el, opt) {
  const a = {};
  const stil = el.getAttribute("style") ?? "";
  for (const teil of stil.split(";")) {
    const k = teil.indexOf(":");
    if (k < 0) continue;
    const prop = teil.slice(0, k).trim().toLowerCase();
    const wert = teil.slice(k + 1).trim();
    if (prop === "color") {
      const f = normFarbe(wert);
      const rgb = f ? hexZuRgb(f.slice(0, 7)) : null;
      if (f && rgb) {
        const { l, s } = farbton(rgb);
        if (!(l < 0.16 && s < 0.5) && l < 0.93) a.c = f.slice(0, 7);
      }
    } else if (prop === "font-size") {
      const px = /^([\d.]+)px$/.exec(wert);
      const pt = /^([\d.]+)pt$/.exec(wert);
      if (px && parseFloat(px[1]) >= 17 || pt && parseFloat(pt[1]) >= 13) a.gr = true;
    } else if (prop === "--en-highlight") {
      const ton = EN_MARKER[wert.toLowerCase()];
      a.bg = ton === void 0 || wert.toLowerCase() === "yellow" ? "" : naechsterMarker(ton, opt.marker);
    } else if (prop === "-evernote-highlight") {
      if (wert === "true" && a.bg === void 0) a.bg = "";
    } else if (prop === "background-color" || prop === "background") {
      if (a.bg !== void 0) continue;
      const f = normFarbe(wert);
      const rgb = f ? hexZuRgb(f.slice(0, 7)) : null;
      if (rgb) {
        const { h, l, s } = farbton(rgb);
        if (l < 0.95 && s > 0.15) a.bg = naechsterMarker(h, opt.marker);
      }
    } else if (prop === "font-weight") {
      if (/^(bold|bolder|[6-9]00)$/.test(wert.toLowerCase())) a.b = true;
    } else if (prop === "font-style") {
      if (wert.toLowerCase() === "italic") a.i = true;
    } else if (prop === "text-decoration" || prop === "text-decoration-line") {
      if (/underline/.test(wert)) a.u = true;
      if (/line-through/.test(wert)) a.s = true;
    }
  }
  if (el.tagName.toLowerCase() === "font") {
    const f = normFarbe(el.getAttribute("color") ?? "");
    if (f && f.startsWith("#") && !a.c) a.c = f.slice(0, 7);
  }
  return a;
}
function hatStil(el, name) {
  return new RegExp(`(^|;)\\s*${name}\\s*:\\s*true`).test(el.getAttribute("style") ?? "");
}
var Wandler = class _Wandler {
  constructor(opt) {
    this.zeilen = [];
    this.akt = [];
    this.gruppe = 0;
    this.listen = [];
    this.zitat = 0;
    this.kopf = 0;
    this.punktOffen = null;
    this.inhaltImBlock = false;
    this.brImBlock = false;
    this.aufgabe = null;
    this.opt = opt;
  }
  text(t2, a) {
    for (const ch of t2) {
      if (ch === "\n") {
        if (this.punktOffen) this.akt.push({ ch: " ", pos: 0, a: { ...a }, h: {}, sp: 0 });
        else this.zeilenende(true);
        continue;
      }
      if (ch === "\r") continue;
      const c = ch === "\xA0" || ch === "	" ? " " : ch;
      for (let i = 0; i < c.length; i++) this.akt.push({ ch: c[i], pos: 0, a: { ...a }, h: {}, sp: 0 });
    }
  }
  roh(t2, a) {
    if (!t2) return;
    const g = ++this.gruppe + 5e5;
    for (let i = 0; i < t2.length; i++) this.akt.push({ ch: t2[i], pos: 0, a: { ...a }, h: {}, sp: g });
  }
  praefix() {
    let p = "> ".repeat(this.zitat);
    if (this.punktOffen) {
      p += this.punktOffen.praefix;
    } else if (this.aufgabe !== null) p += this.aufgabe ? "- [x] " : "- [ ] ";
    else if (this.kopf) p += "#".repeat(this.kopf) + " ";
    return p;
  }
  /** Schließt die laufende Zeile ab. leerErlaubt: eine leere Zeile zählt als Leerzeile. */
  zeilenende(leerErlaubt = false) {
    let z = this.akt;
    this.akt = [];
    while (z.length && /\s/.test(z[z.length - 1].ch) && !z[z.length - 1].sp) z.pop();
    let s = 0;
    while (s < z.length && /\s/.test(z[s].ch) && !z[s].sp) s++;
    z = z.slice(s);
    if (!z.length) {
      if (leerErlaubt && !this.punktOffen) this.zeilen.push("");
      return;
    }
    this.inhaltImBlock = true;
    const praefix = this.praefix();
    if (this.punktOffen && this.punktOffen.erste) {
      this.punktOffen.erste = false;
      this.punktOffen.praefix = this.punktOffen.praefix.replace(/[^\t]*$/, "") + "	";
    }
    this.aufgabe = null;
    this.zeilen.push(schreibeZeile(praefix, z));
  }
  block(el, tun) {
    this.zeilenende();
    const altInhalt = this.inhaltImBlock;
    const altBr = this.brImBlock;
    this.inhaltImBlock = false;
    this.brImBlock = false;
    tun();
    this.zeilenende();
    if (!this.inhaltImBlock && this.brImBlock && !this.punktOffen) this.zeilen.push("");
    this.inhaltImBlock = altInhalt || this.inhaltImBlock;
    this.brImBlock = altBr;
  }
  gehe(node, a) {
    if (node.nodeType === 3) {
      this.text(node.data, a);
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node;
    const name = el.tagName.toLowerCase();
    const stil = el.getAttribute("style") ?? "";
    if (/display\s*:\s*none/.test(stil)) return;
    const kinder = (attrs) => {
      for (const k of Array.from(el.childNodes)) this.gehe(k, attrs);
    };
    switch (name) {
      case "br":
        if (this.akt.some((z) => z.sp || !/\s/.test(z.ch))) this.zeilenende();
        else this.brImBlock = true;
        return;
      case "hr":
        this.zeilenende();
        this.zeilen.push("\0hr");
        return;
      case "en-media": {
        const e = this.opt.anhang((el.getAttribute("hash") ?? "").toLowerCase());
        if (e) this.roh(e, {});
        return;
      }
      case "en-todo":
        this.zeilenende();
        this.aufgabe = el.getAttribute("checked") === "true";
        return;
      case "en-crypt":
        this.text(t("[verschl\xFCsselter Text]"), a);
        return;
      case "img": {
        const src = el.getAttribute("src") ?? "";
        if (/^https?:/i.test(src)) this.roh(`![](${src.replace(/[()\s]/g, encodeURIComponent)})`, {});
        return;
      }
      case "a": {
        const href = (el.getAttribute("href") ?? "").trim();
        const text = el.textContent ?? "";
        if (!href || !text.trim()) {
          kinder(a);
          return;
        }
        if (text.trim() === href && /^https?:\/\//i.test(href) && !/[<>\s]/.test(href)) {
          this.roh(href, a);
          return;
        }
        this.roh("[", a);
        kinder({ ...a, u: void 0 });
        this.roh(`](${href.replace(/[()\s<>]/g, encodeURIComponent)})`, a);
        return;
      }
      case "code":
        if (!el.closest("pre")) {
          const t2 = (el.textContent ?? "").replace(/\n/g, " ");
          const zaun = t2.includes("`") ? "``" : "`";
          this.roh(zaun + (t2.startsWith("`") || t2.endsWith("`") ? ` ${t2} ` : t2) + zaun, {});
          return;
        }
        break;
      case "pre":
        this.code(el);
        return;
      case "table":
        this.tabelle(el);
        return;
      case "ul":
      case "ol":
        this.liste(el, name);
        return;
      case "li":
        this.punkt(el, a);
        return;
    }
    if (name === "div" && hatStil(el, "--en-codeblock")) {
      this.code(el);
      return;
    }
    const neu = { ...a };
    if (name === "b" || name === "strong") neu.b = true;
    else if (name === "i" || name === "em") neu.i = true;
    else if (name === "u" || name === "ins") neu.u = true;
    else if (name === "s" || name === "strike" || name === "del") neu.s = true;
    else if (name === "mark") neu.bg = neu.bg ?? "";
    if (stil || name === "font") Object.assign(neu, stilAttrs(el, this.opt));
    if (/^h[1-6]$/.test(name)) {
      if (this.punktOffen) {
        kinder(neu);
        return;
      }
      this.block(el, () => {
        this.kopf = +name[1];
        kinder({ ...neu, b: void 0 });
        this.zeilenende();
        this.kopf = 0;
      });
      return;
    }
    if (name === "blockquote" || name === "div" && hatStil(el, "--en-blockquote")) {
      this.block(el, () => {
        this.zitat++;
        kinder(neu);
        this.zeilenende();
        this.zitat--;
      });
      return;
    }
    if (BLOCK2.has(name)) this.block(el, () => kinder(neu));
    else kinder(neu);
  }
  liste(el, name) {
    this.zeilenende();
    const eltern = this.listen[this.listen.length - 1];
    const alterPunkt = this.punktOffen;
    const tiefe = eltern ? eltern.punkte > 0 || alterPunkt ? eltern.tiefe + 1 : eltern.tiefe : 0;
    const l = { art: hatStil(el, "--en-todo") ? "todo" : name === "ol" ? "ol" : "ul", nr: 0, tiefe, punkte: 0 };
    this.listen.push(l);
    this.punktOffen = null;
    for (const k of Array.from(el.childNodes)) this.gehe(k, {});
    this.zeilenende();
    this.listen.pop();
    this.punktOffen = alterPunkt;
    if (!this.listen.length) this.zeilen.push("\0listenende");
  }
  punkt(el, a) {
    const l = this.listen[this.listen.length - 1];
    if (!l) {
      this.block(el, () => {
        for (const k of Array.from(el.childNodes)) this.gehe(k, a);
      });
      return;
    }
    this.zeilenende();
    l.nr++;
    l.punkte++;
    const zeichen = l.art === "ol" ? `${l.nr}. ` : l.art === "todo" ? hatStil(el, "--en-checked") ? "- [x] " : "- [ ] " : "- ";
    const vorher = this.zeilen.length;
    this.punktOffen = { praefix: "	".repeat(l.tiefe) + zeichen, erste: true };
    const meiner = this.punktOffen;
    for (const k of Array.from(el.childNodes)) {
      this.punktOffen = meiner;
      this.gehe(k, a);
    }
    this.punktOffen = meiner;
    this.zeilenende();
    this.punktOffen = null;
    if (this.zeilen.length === vorher) {
      l.nr--;
      l.punkte--;
    }
  }
  code(el) {
    this.zeilenende();
    const teile = [];
    const sammle2 = (n) => {
      if (n.nodeType === 3) teile.push(n.data);
      else if (n.nodeType === 1) {
        const e = n;
        const nm = e.tagName.toLowerCase();
        if (nm === "br") teile.push("\n");
        else {
          for (const k of Array.from(e.childNodes)) sammle2(k);
          if (nm === "div" || nm === "p") teile.push("\n");
        }
      }
    };
    for (const k of Array.from(el.childNodes)) sammle2(k);
    const text = teile.join("").replace(/ /g, " ").replace(/\n+$/, "");
    const zaun = text.includes("```") ? "````" : "```";
    this.zeilen.push("\0block", zaun, ...text.split("\n"), zaun, "\0block");
  }
  tabelle(el) {
    this.zeilenende();
    const reihen = [];
    for (const tr of Array.from(el.querySelectorAll("tr"))) {
      if (tr.closest("table") !== el) continue;
      const zellen2 = [];
      for (const td of Array.from(tr.children)) {
        if (!/^t[dh]$/i.test(td.tagName)) continue;
        const w = new _Wandler(this.opt);
        w.gehe(td, {});
        w.zeilenende();
        zellen2.push(w.fertig().join("<br>").replace(/\|/g, "\\|"));
      }
      if (zellen2.length) reihen.push(zellen2);
    }
    if (!reihen.length) return;
    const breite = Math.max(...reihen.map((r) => r.length));
    const zeile = (r) => "| " + Array.from({ length: breite }, (_, i) => r[i] ?? "").join(" | ") + " |";
    this.zeilen.push("\0block", zeile(reihen[0]), "| " + Array.from({ length: breite }, () => "---").join(" | ") + " |", ...reihen.slice(1).map(zeile), "\0block");
  }
  fertig() {
    this.zeilenende();
    const out = [];
    const leerDavor = () => {
      if (out.length && out[out.length - 1] !== "") out.push("");
    };
    let brauchtLeer = false;
    let imBlock = false;
    for (const z of this.zeilen) {
      if (z === "\0listenende") {
        brauchtLeer = true;
        continue;
      }
      if (z === "\0block") {
        if (!imBlock) leerDavor();
        else brauchtLeer = true;
        imBlock = !imBlock;
        continue;
      }
      if (z === "\0hr") {
        leerDavor();
        out.push("---");
        brauchtLeer = true;
        continue;
      }
      if (z === "") {
        if (out.length >= 2 && out[out.length - 1] === "" && out[out.length - 2] === "") continue;
        if (!out.length) continue;
        out.push("");
        brauchtLeer = false;
        continue;
      }
      if (brauchtLeer) leerDavor();
      brauchtLeer = false;
      out.push(z);
    }
    while (out.length && out[out.length - 1] === "") out.pop();
    return out;
  }
};
function schreibeZeile(praefix, roh) {
  const ganz = roh.map((z2) => z2.ch).join("");
  const klammern = /\[[^\]]*\]\(|\[\[|\[\^/.test(roh.filter((z2) => !z2.sp).map((z2) => z2.ch).join(""));
  const z = [];
  let g = 9e5;
  const schuetze = (x) => z.push({ ...x, ch: "\\" + x.ch, sp: ++g });
  for (let i = 0; i < roh.length; i++) {
    const x = roh[i];
    if (x.sp) {
      z.push(x);
      continue;
    }
    const vor = i > 0 && !roh[i - 1].sp ? roh[i - 1].ch : "";
    const nach = i + 1 < roh.length && !roh[i + 1].sp ? roh[i + 1].ch : "";
    const wort = /[\p{L}\p{N}]/u;
    const c = x.ch;
    if (c === "\\" || c === "*" || c === "`") schuetze(x);
    else if (c === "_" && !(wort.test(vor) && wort.test(nach))) schuetze(x);
    else if (c === "<" && /[a-zA-Z/!]/.test(nach)) schuetze(x);
    else if ((c === "[" || c === "]") && klammern) schuetze(x);
    else if (c === "~" && (vor === "~" || nach === "~") || c === "=" && (vor === "=" || nach === "=")) schuetze(x);
    else if (c === "&" && /^&#?\w+;/.test(ganz.slice(i, i + 12))) schuetze(x);
    else if (c === "%" && nach === "%") schuetze(x);
    else if (c === "$") schuetze(x);
    else z.push(x);
  }
  {
    const start = z.filter((x) => !x.sp).length === z.length ? ganz : z.map((x) => x.ch).join("");
    const erstes = z[0];
    if (erstes && !erstes.sp) {
      if (/^(?:[-+]\s|[-+]$|>|#{1,6}(?:\s|$))/.test(start) || /^(?:-{3,}|_{3,}|={3,})\s*$/.test(start)) z[0] = { ...erstes, ch: "\\" + erstes.ch, sp: ++g };
      else {
        const m = /^(\d{1,9})([.)])(?:\s|$)/.exec(start);
        if (m) {
          const idx = m[1].length;
          if (z[idx] && !z[idx].sp) z[idx] = { ...z[idx], ch: "\\" + z[idx].ch, sp: ++g };
        }
      }
    }
  }
  const sicher = schreibeSicher({ text: "", praefix, z, marken: [], fremd: false });
  if (sicher) {
    const p = parse(sicher.text);
    if (p.praefix === praefix && klartext(p) === z.map((x) => x.ch).join("")) return sicher.text;
  }
  return serialisiere({ praefix, z: z.map((x) => ({ ...x, a: {} })) }).text;
}
function enmlZuMarkdown(enml, dom, opt) {
  let html = enml.replace(/<\?xml[^>]*\?>/g, "").replace(/<!DOCTYPE[^>]*>/gi, "");
  html = html.replace(/<(?!br\b|hr\b|img\b|input\b|col\b|area\b|base\b|meta\b|link\b|wbr\b)([a-zA-Z][\w-]*)((?:\s[^<>]*?)?)\/>/g, "<$1$2></$1>");
  const doc = dom.parseFromString(html, "text/html");
  const wurzel = doc.querySelector("en-note") ?? doc.body;
  const w = new Wandler(opt);
  if (wurzel) for (const k of Array.from(wurzel.childNodes)) w.gehe(k, {});
  return w.fertig().join("\n");
}
function dateiname(titel) {
  const t2 = titel.replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").slice(0, 120).trim();
  return t2 || t("Ohne Titel");
}
function lokal(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function eigenschaften(n) {
  const z = [];
  if (n.erstellt) z.push(t("erstellt") + ": " + lokal(n.erstellt));
  if (n.geaendert) z.push(t("ge\xE4ndert") + ": " + lokal(n.geaendert));
  const tags = n.tags.map((t2) => t2.replace(/[\s#,]+/g, "-").replace(/^-+|-+$/g, "")).filter(Boolean);
  if (tags.length) z.push("tags:", ...tags.map((t2) => `  - ${JSON.stringify(t2)}`));
  if (/^https?:\/\//i.test(n.quelle)) z.push(t("quelle") + ": " + JSON.stringify(n.quelle));
  return z.length ? "---\n" + z.join("\n") + "\n---\n" : "";
}
function md5(bytes) {
  const K = new Int32Array(64);
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const n = bytes.length;
  const laenge = (n + 8 >>> 6) + 1 << 6;
  const buf = new Uint8Array(laenge);
  buf.set(bytes);
  buf[n] = 128;
  const dv = new DataView(buf.buffer);
  dv.setUint32(laenge - 8, n << 3 >>> 0, true);
  dv.setUint32(laenge - 4, Math.floor(n / 536870912), true);
  let a0 = 1732584193, b0 = 4023233417 | 0, c0 = 2562383102 | 0, d0 = 271733878;
  const M = new Int32Array(16);
  for (let off = 0; off < laenge; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = dv.getInt32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) {
        F = B & C | ~B & D;
        g = i;
      } else if (i < 32) {
        F = D & B | ~D & C;
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = 7 * i % 16;
      }
      F = F + A + K[i] + M[g] | 0;
      A = D;
      D = C;
      C = B;
      const s = S[(i >> 4 << 2) + (i & 3)];
      B = B + (F << s | F >>> 32 - s) | 0;
    }
    a0 = a0 + A | 0;
    b0 = b0 + B | 0;
    c0 = c0 + C | 0;
    d0 = d0 + D | 0;
  }
  const hex = (v) => [0, 8, 16, 24].map((s) => (v >>> s & 255).toString(16).padStart(2, "0")).join("");
  return hex(a0) + hex(b0) + hex(c0) + hex(d0);
}
function base64ZuBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// src/importfenster.ts
var ENDUNG = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/svg+xml": "svg", "application/pdf": "pdf", "audio/mpeg": "mp3", "audio/x-m4a": "m4a", "audio/wav": "wav", "video/mp4": "mp4", "text/plain": "txt" };
async function ordnerSichern(app, pfad) {
  const teile = pfad.split("/").filter(Boolean);
  let akt = "";
  for (const t2 of teile) {
    akt = akt ? akt + "/" + t2 : t2;
    const da = app.vault.getAbstractFileByPath(akt);
    if (!da) await app.vault.createFolder(akt);
    else if (!(da instanceof import_obsidian4.TFolder)) throw new Error(t("\u201E{pfad}\u201C ist eine Datei, kein Ordner.", { pfad: akt }));
  }
}
async function importiereNotiz(plugin, n, ordner, ueberspringen, erg) {
  const app = plugin.app;
  const name = dateiname(n.titel);
  let pfad = (0, import_obsidian4.normalizePath)(`${ordner}/${name}.md`);
  if (app.vault.getAbstractFileByPath(pfad)) {
    if (ueberspringen) {
      erg.uebersprungen.push(name);
      return;
    }
    for (let i = 2; ; i++) {
      pfad = (0, import_obsidian4.normalizePath)(`${ordner}/${name} ${i}.md`);
      if (!app.vault.getAbstractFileByPath(pfad)) break;
    }
  }
  const gebraucht = new Set([...n.enml.matchAll(/<en-media[^>]*\shash="([0-9a-fA-F]{32})"/g)].map((m) => m[1].toLowerCase()));
  const einbettung = /* @__PURE__ */ new Map();
  let nr = 0;
  for (const a of n.anhaenge) {
    if (!gebraucht.size) break;
    const bytes = base64ZuBytes(a.base64);
    const hash = md5(bytes);
    if (!gebraucht.has(hash) || einbettung.has(hash)) continue;
    nr++;
    const endung = ENDUNG[a.mime] ?? (a.mime.split("/")[1] ?? "bin").replace(/[^a-z0-9]/gi, "").slice(0, 5);
    let dn = dateiname(a.name || `${name} ${nr}.${endung}`);
    if (!/\.[a-z0-9]{1,5}$/i.test(dn)) dn += "." + endung;
    const ziel = await app.fileManager.getAvailablePathForAttachment(dn, pfad);
    const datei = await app.vault.createBinary(ziel, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    einbettung.set(hash, `![[${datei.name}]]`);
  }
  const md = eigenschaften(n) + enmlZuMarkdown(n.enml, new DOMParser(), { marker: plugin.einstellungen.markerfarben.map((f) => f.farbe), anhang: (h) => einbettung.get(h) ?? null });
  const zeit = {};
  if (n.erstellt) zeit.ctime = n.erstellt.getTime();
  if (n.geaendert) zeit.mtime = n.geaendert.getTime();
  await app.vault.create(pfad, md + "\n", zeit);
  erg.neu.push(pfad);
}
async function importiereEnex(plugin, xml, dateiName, ordner, ueberspringen, erg, melde) {
  let gefunden = 0;
  for (const n of leseEnex(xml)) {
    gefunden++;
    melde?.(n.titel || t("Ohne Titel"));
    try {
      await importiereNotiz(plugin, n, ordner, ueberspringen, erg);
    } catch (e) {
      erg.fehler.push(`${n.titel || t("Ohne Titel")}: ${e instanceof Error ? e.message : String(e)}`);
    }
    await sleep(0);
  }
  if (!gefunden) erg.fehler.push(t("{datei}: keine Notizen gefunden. Ist es eine ENEX-Datei?", { datei: dateiName }));
}
async function importiereInOrdner(plugin, xml, dateiName, ordner, ueberspringen) {
  const erg = { neu: [], uebersprungen: [], fehler: [] };
  const ziel = (0, import_obsidian4.normalizePath)(ordner.trim() || "Evernote Import");
  await ordnerSichern(plugin.app, ziel);
  await importiereEnex(plugin, xml, dateiName, ziel, ueberspringen, erg);
  return erg;
}
var ImportFenster = class extends import_obsidian4.Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this.dateien = [];
    this.ueberspringen = true;
    this.laeuft = false;
    this.ordner = plugin.einstellungen.importOrdner;
  }
  onOpen() {
    this.setTitle(t("Evernote-Datei importieren"));
    const el = this.contentEl;
    el.createEl("p", { text: t("So bekommst du die Datei: In Evernote ein Notizbuch oder einzelne Notizen markieren, dann \u201EExportieren\u201C w\xE4hlen und das Format ENEX nehmen."), cls: "setting-item-description" });
    const stand = createDiv("evl-import-stand");
    new import_obsidian4.Setting(el).setName(t("ENEX-Datei")).setDesc(t("Du kannst mehrere Dateien auf einmal w\xE4hlen.")).addButton(
      (b) => b.setButtonText(t("Datei w\xE4hlen \u2026")).onClick(() => {
        const input = createEl("input", { type: "file", attr: { accept: ".enex", multiple: "true" } });
        input.addEventListener("change", () => {
          this.dateien = Array.from(input.files ?? []);
          stand.setText(this.dateien.length ? t("Gew\xE4hlt: {dateien}", { dateien: this.dateien.map((f) => f.name).join(", ") }) : t("Noch keine Datei gew\xE4hlt."));
        });
        input.click();
      })
    );
    new import_obsidian4.Setting(el).setName(t("Zielordner")).setDesc(t("Ordner im Vault. Er wird angelegt, wenn es ihn noch nicht gibt.")).addText((t2) => t2.setValue(this.ordner).onChange((v) => this.ordner = v));
    new import_obsidian4.Setting(el).setName(t("Vorhandene Notizen \xFCberspringen")).setDesc(t("An: Gibt es im Zielordner schon eine Notiz mit demselben Namen, bleibt sie unber\xFChrt. Aus: Die neue Notiz bekommt eine Nummer am Namen.")).addToggle((t2) => t2.setValue(this.ueberspringen).onChange((v) => this.ueberspringen = v));
    el.appendChild(stand);
    stand.setText(t("Noch keine Datei gew\xE4hlt."));
    new import_obsidian4.Setting(el).addButton((b) => b.setButtonText(t("Schlie\xDFen")).onClick(() => this.close())).addButton(
      (b) => b.setButtonText(t("Importieren")).setCta().onClick(async () => {
        if (this.laeuft) return;
        if (!this.dateien.length) {
          new import_obsidian4.Notice(t("Bitte zuerst eine ENEX-Datei w\xE4hlen."));
          return;
        }
        const ordner = (0, import_obsidian4.normalizePath)(this.ordner.trim() || "Evernote Import");
        this.laeuft = true;
        b.setDisabled(true);
        const erg = { neu: [], uebersprungen: [], fehler: [] };
        try {
          await ordnerSichern(this.app, ordner);
          this.plugin.einstellungen.importOrdner = ordner;
          await this.plugin.speichern();
          for (const datei of this.dateien) {
            try {
              await importiereEnex(this.plugin, await datei.text(), datei.name, ordner, this.ueberspringen, erg, (titel) => stand.setText(t("Importiere: {titel} \u2026", { titel })));
            } catch (e) {
              erg.fehler.push(`${datei.name}: ${e instanceof Error ? e.message : String(e)}`);
            }
          }
        } catch (e) {
          erg.fehler.push(e instanceof Error ? e.message : String(e));
        }
        this.laeuft = false;
        b.setDisabled(false);
        stand.empty();
        stand.createEl("p", { text: t("Fertig: {neu} importiert, {uebersprungen} \xFCbersprungen, {fehler} Fehler. Ordner: {ordner}", { neu: erg.neu.length, uebersprungen: erg.uebersprungen.length, fehler: erg.fehler.length, ordner }) });
        if (erg.fehler.length) {
          const ul = stand.createEl("ul");
          for (const f of erg.fehler.slice(0, 30)) ul.createEl("li", { text: f });
        }
        if (erg.neu.length === 1) {
          const f = this.app.vault.getFileByPath(erg.neu[0]);
          if (f) {
            this.close();
            await this.app.workspace.getLeaf(false).openFile(f);
          }
        }
      })
    );
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/leiste.ts
var import_obsidian5 = require("obsidian");
var stile = () => [
  { name: t("Normaler Text"), stufe: 0, icon: "pilcrow" },
  { name: t("\xDCberschrift 1"), stufe: 1, icon: "heading-1" },
  { name: t("\xDCberschrift 2"), stufe: 2, icon: "heading-2" },
  { name: t("\xDCberschrift 3"), stufe: 3, icon: "heading-3" },
  { name: t("\xDCberschrift 4"), stufe: 4, icon: "heading-4" }
];
var einfuegen = () => [
  { name: t("Tabelle"), aktion: "tabelle", icon: "table" },
  { name: t("Trennlinie"), aktion: "linie", icon: "minus" },
  { name: t("Zitat"), aktion: "zitat", icon: "quote" },
  { name: t("Bild oder Datei"), aktion: "datei", icon: "paperclip" }
];
function farbenFuer(plugin, art) {
  return art === "c" ? plugin.einstellungen.schriftfarben : [{ name: t("Gelb (Standard)"), farbe: "" }, ...plugin.einstellungen.markerfarben];
}
function musterStil(art, farbe) {
  return art === "c" ? farbe : farbe || "var(--text-highlight-bg)";
}
function taste(el, tun) {
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      tun();
    }
  });
}
function baueEinfuegen(el, plugin, aktion, emoji, opt) {
  const liste = el.createDiv("evl-bausteine");
  for (const b of einfuegen()) {
    const k = liste.createDiv({ cls: "evl-baustein", attr: { role: "menuitem", tabindex: "0" } });
    (0, import_obsidian5.setIcon)(k.createSpan("evl-baustein-icon"), b.icon);
    k.createSpan({ text: b.name });
    k.addEventListener("click", () => aktion(b.aktion));
    taste(k, () => aktion(b.aktion));
  }
  const such = opt.suche ? el.createEl("input", { type: "search", cls: "evl-suche", attr: { placeholder: t("Emoji suchen, zum Beispiel Feuer"), "aria-label": t("Emoji suchen"), spellcheck: "false", enterkeyhint: "done" } }) : null;
  const rollen = el.createDiv("evl-emojis");
  const gruppe = (name, zeichen) => {
    if (!zeichen.length) return;
    rollen.createDiv({ cls: "evl-emoji-titel", text: name });
    const raster = rollen.createDiv("evl-emoji-raster");
    for (const z of zeichen) {
      const name2 = emojiName(z);
      const k = raster.createDiv({ cls: "evl-emoji", text: z, attr: { role: "menuitem", tabindex: "0", "aria-label": t("{name} einf\xFCgen", { name: name2 }) } });
      if (name2 !== z) (0, import_obsidian5.setTooltip)(k, name2, { placement: "bottom" });
      k.addEventListener("click", () => emoji(z));
      taste(k, () => emoji(z));
    }
  };
  const treffer = () => such ? sucheEmojis(such.value, [...zerlege(plugin.einstellungen.emojiEigene), ...plugin.einstellungen.emojiZuletzt]) : [];
  const zeichne = () => {
    rollen.empty();
    rollen.scrollTop = 0;
    if (such && such.value.trim()) {
      const t2 = treffer();
      if (t2.length) gruppe(t("Treffer"), t2);
      else rollen.createDiv({ cls: "evl-emoji-leer", text: t("Nichts gefunden. Versuch ein anderes Wort, zum Beispiel \u201EHerz\u201C oder \u201ELicht\u201C.") });
      return;
    }
    gruppe(t("Meine"), zerlege(plugin.einstellungen.emojiEigene));
    gruppe(t("Zuletzt benutzt"), plugin.einstellungen.emojiZuletzt);
    for (const g of EMOJI_GRUPPEN) gruppe(gruppenName(g.name), g.emojis.map((e) => e.z));
  };
  zeichne();
  if (!such) return;
  such.addEventListener("input", zeichne);
  such.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    e.preventDefault();
    const t2 = treffer();
    if (t2.length) opt.enter(t2[0]);
  });
  if (opt.fokus) window.setTimeout(() => such.focus(), 0);
}
var EinfuegenFenster = class extends import_obsidian5.Modal {
  constructor(app, plugin, aktion, emoji) {
    super(app);
    this.plugin = plugin;
    this.aktion = aktion;
    this.emoji = emoji;
  }
  onOpen() {
    this.setTitle(t("Einf\xFCgen"));
    this.contentEl.addClass("evl-einfuegen");
    const waehle = (e) => {
      this.close();
      this.emoji(e);
    };
    baueEinfuegen(
      this.contentEl,
      this.plugin,
      (a) => {
        this.close();
        this.aktion(a);
      },
      waehle,
      // am Handy nicht sofort ins Suchfeld springen: die Tastatur würde die Auswahl verdecken
      { suche: true, fokus: !import_obsidian5.Platform.isMobile, enter: waehle }
    );
  }
  onClose() {
    this.contentEl.empty();
  }
};
var FarbFenster = class extends import_obsidian5.Modal {
  constructor(app, plugin, art, waehle) {
    super(app);
    this.plugin = plugin;
    this.art = art;
    this.waehle = waehle;
  }
  onOpen() {
    this.setTitle(this.art === "c" ? t("Schriftfarbe") : t("Textmarker"));
    const liste = this.contentEl.createDiv("evl-fenster-liste");
    for (const f of farbenFuer(this.plugin, this.art)) {
      const b = liste.createEl("button", { cls: "evl-fenster-knopf" });
      const m = b.createSpan("evl-muster");
      m.style.backgroundColor = musterStil(this.art, f.farbe);
      b.createSpan({ text: f.name });
      b.addEventListener("click", () => {
        this.close();
        this.waehle(f.farbe);
      });
    }
    const weg = liste.createEl("button", { cls: "evl-fenster-knopf" });
    (0, import_obsidian5.setIcon)(weg.createSpan("evl-muster evl-muster-leer"), "ban");
    weg.createSpan({ text: this.art === "c" ? t("Farbe entfernen") : t("Marker entfernen") });
    weg.addEventListener("click", () => {
      this.close();
      this.waehle(null);
    });
  }
  onClose() {
    this.contentEl.empty();
  }
};
var Leiste = class {
  constructor(plugin, view) {
    this.plugin = plugin;
    this.view = view;
    this.palette = null;
    this.zu = null;
    this.striche = {};
    this.knoepfe = {};
    this.aa = null;
    this.el = createDiv({ cls: "evl-leiste", attr: { role: "toolbar", "aria-label": t("Formatierung") } });
    this.el.addEventListener("mousedown", (e) => e.preventDefault());
    this.baue();
  }
  knopf(eltern, icon, titel, tun, cls = "") {
    const b = eltern.createDiv({ cls: "clickable-icon evl-knopf " + cls, attr: { role: "button", tabindex: "0", "aria-label": titel } });
    if (icon) (0, import_obsidian5.setIcon)(b, icon);
    (0, import_obsidian5.setTooltip)(b, titel, { placement: "bottom" });
    b.addEventListener("click", (e) => {
      e.preventDefault();
      tun(e);
    });
    taste(b, () => b.click());
    return b;
  }
  /** Knopf für eine einfache Aktion. Er wird gemerkt, damit er anzeigen kann, ob die Aktion gerade aktiv ist. */
  akt(eltern, icon, titel, aktion) {
    this.knoepfe[aktion] = this.knopf(eltern, icon, titel, () => this.plugin.tue(this.view, aktion));
  }
  gruppe() {
    return this.el.createDiv("evl-gruppe");
  }
  baue() {
    const p = this.plugin;
    const v = this.view;
    let g = this.gruppe();
    const ein = this.knopf(g, "circle-plus", t("Einf\xFCgen: Tabelle, Trennlinie, Zitat, Bild, Emoji"), () => this.oeffneEinfuegen(ein), "evl-breit evl-einfuegen-knopf");
    ein.createSpan({ text: t("Einf\xFCgen"), cls: "evl-wort" });
    (0, import_obsidian5.setIcon)(ein.createSpan("evl-pfeil"), "chevron-down");
    ein.setAttr("aria-haspopup", "true");
    g = this.gruppe();
    this.akt(g, "undo-2", t("R\xFCckg\xE4ngig"), "undo");
    this.akt(g, "redo-2", t("Wiederholen"), "redo");
    g = this.gruppe();
    const stil = this.knopf(g, "", t("Textstil: normaler Text oder \xDCberschrift"), (e) => p.stilMenue(v, e), "evl-breit");
    this.aa = stil.createSpan({ text: "Aa", cls: "evl-aa" });
    (0, import_obsidian5.setIcon)(stil.createSpan("evl-pfeil"), "chevron-down");
    this.knoepfe.stil = stil;
    this.akt(g, "a-large-small", t("Gro\xDFe Schrift an oder aus"), "gross");
    g = this.gruppe();
    this.farbKnopf(g, "c", "baseline", t("Schriftfarbe"));
    g = this.gruppe();
    this.akt(g, "bold", t("Fett"), "fett");
    this.akt(g, "italic", t("Kursiv"), "kursiv");
    this.akt(g, "underline", t("Unterstrichen"), "unterstrichen");
    this.akt(g, "strikethrough", t("Durchgestrichen"), "durchgestrichen");
    g = this.gruppe();
    this.farbKnopf(g, "bg", "highlighter", t("Textmarker"));
    g = this.gruppe();
    this.akt(g, "list", t("Aufz\xE4hlung"), "aufzaehlung");
    this.akt(g, "list-ordered", t("Nummerierung"), "nummerierung");
    this.akt(g, "list-checks", t("Checkliste"), "checkliste");
    g = this.gruppe();
    this.akt(g, "link", t("Link einf\xFCgen"), "link");
    g = this.gruppe();
    this.akt(g, "indent-increase", t("Einr\xFCcken (in Listen)"), "einruecken");
    this.akt(g, "indent-decrease", t("Ausr\xFCcken (in Listen)"), "ausruecken");
    g = this.gruppe();
    this.akt(g, "remove-formatting", t("Formatierung entfernen"), "entfernen");
    this.aktualisiere();
  }
  farbKnopf(g, art, icon, name) {
    const p = this.plugin;
    const paar = g.createDiv("evl-paar");
    const haupt = this.knopf(paar, icon, t("{name}: zuletzt benutzte Farbe anwenden oder entfernen", { name }), () => p.farbe(this.view, art, art === "c" ? p.einstellungen.letzteSchrift : p.einstellungen.letzterMarker), "evl-farbknopf");
    this.striche[art] = haupt.createSpan("evl-strich");
    this.knoepfe[art] = haupt;
    const pfeil = this.knopf(paar, "chevron-down", t("{name}: Farbe w\xE4hlen", { name }), () => this.oeffnePalette(art, paar), "evl-pfeilknopf");
    pfeil.setAttr("aria-haspopup", "true");
  }
  aktualisiere() {
    const e = this.plugin.einstellungen;
    if (this.striche.c) this.striche.c.style.backgroundColor = e.letzteSchrift;
    if (this.striche.bg) this.striche.bg.style.backgroundColor = musterStil("bg", e.letzterMarker);
  }
  /** Zeigt an den Knöpfen, was an der Schreibmarke aktiv ist. */
  zeige(z) {
    const an = {
      fett: z.b,
      kursiv: z.i,
      durchgestrichen: z.s,
      unterstrichen: z.u,
      gross: z.gr,
      c: z.c !== null,
      bg: z.bg !== null,
      stil: z.stufe > 0,
      aufzaehlung: z.liste === "punkt",
      nummerierung: z.liste === "nummer",
      checkliste: z.liste === "aufgabe"
    };
    for (const [k, wert] of Object.entries(an)) {
      const b = this.knoepfe[k];
      if (!b) continue;
      b.toggleClass("is-active", wert);
      b.setAttr("aria-pressed", wert ? "true" : "false");
    }
    if (this.aa) this.aa.setText(z.stufe > 0 ? t("\xDC") + z.stufe : "Aa");
  }
  /** Öffnet ein schwebendes Feld unter dem Knopf. */
  oeffneFeld(anker, cls, fuelle) {
    if (this.palette) {
      this.schliessePalette();
      return;
    }
    const doc = anker.ownerDocument;
    const pal = doc.body.createDiv({ cls: "evl-palette menu " + cls, attr: { role: "menu" } });
    pal.addEventListener("mousedown", (e) => {
      if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
    });
    fuelle(pal);
    const r = anker.getBoundingClientRect();
    pal.style.top = r.bottom + 4 + "px";
    pal.style.left = Math.max(8, Math.min(r.left, doc.documentElement.clientWidth - pal.offsetWidth - 8)) + "px";
    pal.style.maxHeight = Math.max(160, doc.documentElement.clientHeight - r.bottom - 16) + "px";
    this.palette = pal;
    const aussen = (e) => {
      if (!pal.contains(e.target) && !anker.contains(e.target)) this.schliessePalette();
    };
    const esc = (e) => {
      if (e.key === "Escape") this.schliessePalette();
    };
    doc.addEventListener("mousedown", aussen, true);
    doc.addEventListener("keydown", esc, true);
    this.zu = () => {
      doc.removeEventListener("mousedown", aussen, true);
      doc.removeEventListener("keydown", esc, true);
    };
  }
  oeffneEinfuegen(anker) {
    const p = this.plugin;
    if (import_obsidian5.Platform.isPhone) {
      p.einfuegenFenster(this.view);
      return;
    }
    const zelle = inTabellenzelle(this.view.editor);
    this.oeffneFeld(
      anker,
      "evl-einfuegen",
      (feld2) => baueEinfuegen(
        feld2,
        p,
        (a) => {
          this.schliessePalette();
          p.tue(this.view, a);
        },
        (e) => {
          p.emoji(this.view, e);
        },
        {
          suche: !zelle,
          fokus: !zelle,
          enter: (e) => {
            this.schliessePalette();
            p.emoji(this.view, e);
          }
        }
      )
    );
  }
  oeffnePalette(art, anker) {
    const p = this.plugin;
    if (import_obsidian5.Platform.isPhone) {
      new FarbFenster(p.app, p, art, (f) => p.farbe(this.view, art, f)).open();
      return;
    }
    this.oeffneFeld(anker, "", (pal) => {
      const raster = pal.createDiv("evl-raster");
      const aktuell = art === "c" ? p.einstellungen.letzteSchrift : p.einstellungen.letzterMarker;
      for (const f of farbenFuer(p, art)) {
        const b = raster.createDiv({ cls: "evl-muster evl-wahl" + (f.farbe === aktuell ? " evl-aktiv" : ""), attr: { role: "menuitem", tabindex: "0", "aria-label": f.name } });
        b.style.backgroundColor = musterStil(art, f.farbe);
        (0, import_obsidian5.setTooltip)(b, f.name, { placement: "bottom" });
        const waehle = () => {
          this.schliessePalette();
          p.farbe(this.view, art, f.farbe);
        };
        b.addEventListener("click", waehle);
        taste(b, waehle);
      }
      const weg = pal.createDiv({ cls: "evl-ohne", attr: { role: "menuitem", tabindex: "0" } });
      (0, import_obsidian5.setIcon)(weg.createSpan(), "ban");
      weg.createSpan({ text: art === "c" ? t("Farbe entfernen") : t("Marker entfernen") });
      const entferne2 = () => {
        this.schliessePalette();
        p.farbe(this.view, art, null);
      };
      weg.addEventListener("click", entferne2);
      taste(weg, entferne2);
    });
  }
  schliessePalette() {
    this.zu?.();
    this.zu = null;
    const zurueck = !!this.palette && this.palette.contains(this.palette.ownerDocument.activeElement);
    this.palette?.remove();
    this.palette = null;
    if (zurueck) this.view.editor.focus();
  }
  zerstoere() {
    this.schliessePalette();
    this.el.remove();
  }
};
function stilMenue(plugin, view, e) {
  const menu = new import_obsidian5.Menu();
  for (const s of stile()) menu.addItem((i) => i.setTitle(s.name).setIcon(s.icon).onClick(() => plugin.stil(view, s.stufe)));
  if (e) {
    const r = e.currentTarget?.getBoundingClientRect();
    if (r) menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
    else menu.showAtMouseEvent(e);
  } else menu.showAtPosition({ x: window.innerWidth / 2 - 80, y: 120 });
}

// src/main.ts
var ALTE_ID = "evernote-leiste";
var ALTE_BEFEHLE = {
  einfuegen: "insert",
  stil: "style",
  gross: "large",
  farbe: "color",
  "farbe-letzte": "color-last",
  fett: "bold",
  kursiv: "italic",
  unterstrichen: "underline",
  durchgestrichen: "strikethrough",
  marker: "highlight",
  "marker-letzter": "highlight-last",
  checkliste: "checklist",
  link: "link",
  "format-entfernen": "clear-formatting",
  trennlinie: "divider",
  import: "import",
  "stil-0": "style-0",
  "stil-1": "style-1",
  "stil-2": "style-2",
  "stil-3": "style-3",
  "stil-4": "style-4"
};
function obsidianSprache() {
  try {
    if (typeof import_obsidian6.getLanguage === "function") return (0, import_obsidian6.getLanguage)();
    return window.localStorage.getItem("language") || "en";
  } catch {
    return "en";
  }
}
var EvergreenToolbar = class extends import_obsidian6.Plugin {
  constructor() {
    super(...arguments);
    this.leisten = /* @__PURE__ */ new Map();
    this.einbettungZurueck = null;
    this.zustandGeplant = /* @__PURE__ */ new Set();
  }
  async onload() {
    setzeSprache(obsidianSprache());
    this.einstellungen = leseEinstellungen(await this.loadData() ?? await this.vomVorgaenger());
    this.anzeigeSetzen();
    this.einbettungZurueck = obsidianEinbettungAbschalten();
    this.registerEditorExtension(editorErweiterung());
    this.registerEditorExtension(
      import_view3.EditorView.updateListener.of((u) => {
        if (u.selectionSet || u.docChanged || u.focusChanged) this.zustandZeigen(u.view);
      })
    );
    this.registerMarkdownPostProcessor((el) => this.leseansicht(el));
    this.addSettingTab(new EinstellungsSeite(this.app, this));
    this.befehleAnmelden();
    this.registerEvent(this.app.workspace.on("layout-change", () => this.leistenPflegen()));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.leistenPflegen()));
    this.registerEvent(this.app.workspace.on("css-change", () => this.neuZeigen()));
    this.app.workspace.onLayoutReady(() => {
      this.neuZeigen();
      this.leistenPflegen();
    });
  }
  onunload() {
    this.einbettungZurueck?.();
    this.einbettungZurueck = null;
    for (const l of this.leisten.values()) l.zerstoere();
    this.leisten.clear();
    anzeige.an = false;
    this.editorenNeuZeichnen();
    for (const el of Array.from(document.querySelectorAll("[data-evl-farbe]"))) {
      el.style.color = el.dataset.evlFarbe ?? "";
      delete el.dataset.evlFarbe;
    }
  }
  /**
   * Erster Start ohne eigene Einstellungen: die des Vorgängers übernehmen und seine Knöpfe in der Handy-Leiste umschreiben.
   * Der Ordner des Vorgängers wird nur gelesen. Geht etwas schief, startet das Plugin mit den Standardwerten.
   */
  async vomVorgaenger() {
    try {
      const pfad = `${this.app.vault.configDir}/plugins/${ALTE_ID}/data.json`;
      if (!await this.app.vault.adapter.exists(pfad)) return null;
      const daten = JSON.parse(await this.app.vault.adapter.read(pfad));
      await this.saveData(daten);
      const vault = this.app.vault;
      const knoepfe = vault.getConfig?.("mobileToolbarCommands");
      if (Array.isArray(knoepfe) && knoepfe.some((k) => typeof k === "string" && k.startsWith(ALTE_ID + ":"))) {
        const neu = knoepfe.map((k) => {
          if (typeof k !== "string" || !k.startsWith(ALTE_ID + ":")) return k;
          const alt = k.slice(ALTE_ID.length + 1);
          return `${this.manifest.id}:${ALTE_BEFEHLE[alt] ?? alt}`;
        });
        vault.setConfig?.("mobileToolbarCommands", neu);
      }
      return daten;
    } catch (e) {
      console.error("Evergreen Toolbar", e);
      return null;
    }
  }
  async speichern() {
    await this.saveData(this.einstellungen);
    this.neuZeigen();
    this.leistenPflegen();
  }
  async onExternalSettingsChange() {
    this.einstellungen = leseEinstellungen(await this.loadData());
    this.neuZeigen();
    this.leistenPflegen();
  }
  // ---------- Anzeige ----------
  anzeigeSetzen() {
    anzeige.hintergrund = leseHintergrund(document);
    anzeige.anpassen = this.einstellungen.farbenAnpassen;
    anzeige.an = this.einstellungen.bearbeitenWieEvernote;
  }
  editorenNeuZeichnen() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (!(leaf.view instanceof import_obsidian6.MarkdownView)) return;
      const cm = leaf.view.editor.cm;
      try {
        cm?.dispatch({ effects: neuZeichnen.of(null) });
      } catch (e) {
        console.error("Evergreen Toolbar", e);
      }
    });
  }
  neuZeigen() {
    this.anzeigeSetzen();
    this.editorenNeuZeichnen();
    for (const el of Array.from(document.querySelectorAll("[data-evl-farbe]"))) this.farbeAnpassen(el);
    for (const l of this.leisten.values()) l.aktualisiere();
  }
  farbeAnpassen(el) {
    const original = el.dataset.evlFarbe;
    if (!original) return;
    el.style.color = this.einstellungen.farbenAnpassen ? lesbar(original, anzeige.hintergrund) : original;
  }
  /** Leseansicht: Schriftfarben für hell und dunkel lesbar machen. */
  leseansicht(el) {
    for (const s of Array.from(el.querySelectorAll("span[style], font[color]"))) {
      const roh = s.style.color || s.getAttribute("color") || "";
      const f = roh ? normFarbe(roh) : null;
      if (!f || f.length !== 7) continue;
      s.dataset.evlFarbe = f;
      this.farbeAnpassen(s);
    }
  }
  /** Zeigt an den Knöpfen der passenden Leiste, was an der Schreibmarke aktiv ist (gebündelt, höchstens einmal je Bild). */
  zustandZeigen(cm) {
    if (this.zustandGeplant.has(cm)) return;
    this.zustandGeplant.add(cm);
    window.requestAnimationFrame(() => {
      this.zustandGeplant.delete(cm);
      try {
        for (const l of this.leisten.values()) {
          const haupt = l.view.editor.cm;
          if (haupt === cm || haupt?.dom.contains(cm.dom)) l.zeige(zustand(cm));
        }
      } catch (e) {
        console.error("Evergreen Toolbar", e);
      }
    });
  }
  leistenPflegen() {
    const zeigen = !(import_obsidian6.Platform.isPhone && !this.einstellungen.leisteAmHandy);
    const gesehen = /* @__PURE__ */ new Set();
    if (zeigen) {
      this.app.workspace.iterateAllLeaves((leaf) => {
        const v = leaf.view;
        if (!(v instanceof import_obsidian6.MarkdownView)) return;
        gesehen.add(v);
        let l = this.leisten.get(v);
        if (!l) {
          l = new Leiste(this, v);
          this.leisten.set(v, l);
          const cm = v.editor.cm;
          if (cm) this.zustandZeigen(cm);
        }
        if (l.el.parentElement !== v.containerEl) {
          const inhalt = v.containerEl.querySelector(":scope > .view-content");
          if (inhalt) v.containerEl.insertBefore(l.el, inhalt);
        }
        l.el.toggleClass("evl-aus", v.getMode() !== "source");
      });
    }
    for (const [v, l] of this.leisten) {
      if (!gesehen.has(v)) {
        l.zerstoere();
        this.leisten.delete(v);
      }
    }
  }
  // ---------- Aktionen ----------
  /** Aktion aus der Leiste: macht zuerst die zugehörige Notiz aktiv. */
  tue(view, aktion) {
    if (this.app.workspace.getActiveViewOfType(import_obsidian6.MarkdownView) !== view) this.app.workspace.setActiveLeaf(view.leaf, { focus: true });
    this.tueEditor(view.editor, aktion);
  }
  tueEditor(editor, aktion) {
    try {
      switch (aktion) {
        case "undo":
          editor.undo();
          break;
        case "redo":
          editor.redo();
          break;
        case "fett":
          formatiere(editor, "b", true);
          break;
        case "kursiv":
          formatiere(editor, "i", true);
          break;
        case "durchgestrichen":
          formatiere(editor, "s", true);
          break;
        case "unterstrichen":
          formatiere(editor, "u", true);
          break;
        case "gross":
          formatiere(editor, "gr", true);
          break;
        case "checkliste":
          checkliste(editor);
          break;
        case "link":
          linkEinfuegen(this.app, editor);
          return;
        case "entfernen":
          formatEntfernen(editor);
          break;
        case "linie":
          trennlinie(editor);
          break;
        case "tabelle":
          this.eingebaut("editor:insert-table");
          return;
        case "zitat":
          this.eingebaut("editor:toggle-blockquote");
          break;
        case "datei":
          this.eingebaut("editor:attach-file");
          return;
        case "aufzaehlung":
          this.eingebaut("editor:toggle-bullet-list");
          break;
        case "nummerierung":
          this.eingebaut("editor:toggle-numbered-list");
          break;
        case "einruecken":
        case "ausruecken":
          if (!istListe(editor)) new import_obsidian6.Notice(t("Einr\xFCcken und Ausr\xFCcken geht nur in Listen."));
          else this.eingebaut(aktion === "einruecken" ? "editor:indent-list" : "editor:unindent-list");
          break;
      }
    } catch (e) {
      console.error("Evergreen Toolbar", e);
      new import_obsidian6.Notice(t("Das hat nicht geklappt. Die Notiz wurde nicht ver\xE4ndert."));
    }
    fokus(editor);
  }
  eingebaut(id) {
    const befehle = this.app.commands;
    if (!befehle?.executeCommandById || befehle.executeCommandById(id) === false) new import_obsidian6.Notice(t("Diese Funktion gibt es in dieser Obsidian-Version nicht."));
  }
  /** farbe null = Farbe entfernen. Dieselbe Farbe noch einmal entfernt sie wieder. */
  farbe(view, art, farbe) {
    if (this.app.workspace.getActiveViewOfType(import_obsidian6.MarkdownView) !== view) this.app.workspace.setActiveLeaf(view.leaf, { focus: true });
    this.farbeEditor(view.editor, art, farbe);
  }
  farbeEditor(editor, art, farbe) {
    try {
      if (farbe === null) entferne(editor, art);
      else {
        formatiere(editor, art, farbe);
        const e = this.einstellungen;
        const alt = art === "c" ? e.letzteSchrift : e.letzterMarker;
        if (alt !== farbe) {
          if (art === "c") e.letzteSchrift = farbe;
          else e.letzterMarker = farbe;
          void this.saveData(e);
          for (const l of this.leisten.values()) l.aktualisiere();
        }
      }
    } catch (err) {
      console.error("Evergreen Toolbar", err);
      new import_obsidian6.Notice(t("Das hat nicht geklappt. Die Notiz wurde nicht ver\xE4ndert."));
    }
  }
  emoji(view, zeichen) {
    if (this.app.workspace.getActiveViewOfType(import_obsidian6.MarkdownView) !== view) this.app.workspace.setActiveLeaf(view.leaf, { focus: true });
    this.emojiEditor(view.editor, zeichen);
  }
  emojiEditor(editor, zeichen) {
    try {
      textEinfuegen(editor, zeichen);
      const e = this.einstellungen;
      if (e.emojiZuletzt[0] !== zeichen) {
        e.emojiZuletzt = [zeichen, ...e.emojiZuletzt.filter((x) => x !== zeichen)].slice(0, 12);
        void this.saveData(e);
      }
    } catch (err) {
      console.error("Evergreen Toolbar", err);
      new import_obsidian6.Notice(t("Das hat nicht geklappt. Die Notiz wurde nicht ver\xE4ndert."));
    }
  }
  einfuegenFenster(view, editor) {
    const ed = editor ?? view?.editor;
    if (!ed) return;
    new EinfuegenFenster(
      this.app,
      this,
      (a) => this.tueEditor(ed, a),
      (z) => this.emojiEditor(ed, z)
    ).open();
  }
  stil(view, stufe) {
    if (this.app.workspace.getActiveViewOfType(import_obsidian6.MarkdownView) !== view) this.app.workspace.setActiveLeaf(view.leaf, { focus: true });
    ueberschrift(view.editor, stufe);
  }
  stilMenue(view, e) {
    stilMenue(this, view, e);
  }
  importOeffnen() {
    new ImportFenster(this.app, this).open();
  }
  /** Import ohne Fenster (für Skripte): Text einer ENEX-Datei in einen Ordner importieren. */
  importiereEnexText(xml, ordner, ueberspringen = true) {
    return importiereInOrdner(this, xml, "ENEX", ordner, ueberspringen);
  }
  // ---------- Befehle (auch für die Leiste über der Handy-Tastatur und für Tastenkürzel) ----------
  befehleAnmelden() {
    const einfach = [
      ["bold", t("Fett"), "bold", "fett"],
      ["italic", t("Kursiv"), "italic", "kursiv"],
      ["underline", t("Unterstrichen"), "underline", "unterstrichen"],
      ["strikethrough", t("Durchgestrichen"), "strikethrough", "durchgestrichen"],
      ["large", t("Gro\xDFe Schrift an oder aus"), "a-large-small", "gross"],
      ["checklist", t("Checkliste an oder aus"), "list-checks", "checkliste"],
      ["link", t("Link einf\xFCgen"), "link", "link"],
      ["clear-formatting", t("Formatierung entfernen"), "remove-formatting", "entfernen"]
    ];
    for (const [id, name, icon, aktion] of einfach) this.addCommand({ id, name, icon, editorCallback: (editor) => this.tueEditor(editor, aktion) });
    this.addCommand({ id: "insert", name: t("Einf\xFCgen: Tabelle, Trennlinie, Zitat, Bild, Emoji"), icon: "circle-plus", editorCallback: (editor) => this.einfuegenFenster(null, editor) });
    this.addCommand({ id: "divider", name: t("Trennlinie einf\xFCgen"), icon: "minus", editorCallback: (editor) => this.tueEditor(editor, "linie") });
    this.addCommand({ id: "color", name: t("Schriftfarbe w\xE4hlen"), icon: "baseline", editorCallback: (editor) => new FarbFenster(this.app, this, "c", (f) => this.farbeEditor(editor, "c", f)).open() });
    this.addCommand({ id: "color-last", name: t("Schriftfarbe: zuletzt benutzte anwenden"), icon: "baseline", editorCallback: (editor) => this.farbeEditor(editor, "c", this.einstellungen.letzteSchrift) });
    this.addCommand({ id: "highlight", name: t("Textmarker w\xE4hlen"), icon: "highlighter", editorCallback: (editor) => new FarbFenster(this.app, this, "bg", (f) => this.farbeEditor(editor, "bg", f)).open() });
    this.addCommand({ id: "highlight-last", name: t("Textmarker: zuletzt benutzten anwenden"), icon: "highlighter", editorCallback: (editor) => this.farbeEditor(editor, "bg", this.einstellungen.letzterMarker) });
    this.addCommand({
      id: "style",
      name: t("Textstil w\xE4hlen (normaler Text, \xDCberschrift)"),
      icon: "heading",
      editorCallback: (_editor, ctx) => {
        if (ctx instanceof import_obsidian6.MarkdownView) stilMenue(this, ctx, null);
      }
    });
    for (const s of stile()) this.addCommand({ id: "style-" + s.stufe, name: s.name, icon: s.icon, editorCallback: (editor) => ueberschrift(editor, s.stufe) });
    this.addCommand({ id: "import", name: t("Evernote-Datei importieren (ENEX)"), icon: "import", callback: () => this.importOeffnen() });
  }
  /** Trägt die Knöpfe in Obsidians Leiste über der Handy-Tastatur ein. */
  handyLeisteEinrichten() {
    const vault = this.app.vault;
    if (typeof vault.setConfig !== "function") return false;
    const e = (id) => `${this.manifest.id}:${id}`;
    try {
      vault.setConfig("mobileToolbarCommands", [
        e("insert"),
        "editor:undo",
        "editor:redo",
        e("style"),
        e("large"),
        e("color"),
        e("bold"),
        e("italic"),
        e("underline"),
        e("strikethrough"),
        e("highlight"),
        "editor:toggle-bullet-list",
        "editor:toggle-numbered-list",
        e("checklist"),
        e("link"),
        "editor:indent-list",
        "editor:unindent-list",
        e("clear-formatting"),
        "editor:configure-toolbar"
      ]);
      return true;
    } catch (err) {
      console.error("Evergreen Toolbar", err);
      return false;
    }
  }
};
