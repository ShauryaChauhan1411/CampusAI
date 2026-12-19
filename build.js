/**
 * Zero-dependency production bundler & minifier for CampusAI.
 * Bundles all JS into dist/app.min.js and CSS into dist/styles.min.css
 * so DevTools -> Sources only sees a single compact bundle instead of js/*.
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = __dirname;
const DIST = path.join(ROOT, "dist");

const JS_FILES = [
  "js/pyq-drive-data.js",
  "js/data-mock.js",
  "js/firebase-store.js",
  "js/secrets.js",
  "js/ai-engine.js",
  "js/marketplace.js",
  "js/academic.js",
  "js/complaints-mess.js",
  "js/vault.js",
  "js/desk-tools.js",
  "js/app.js"
];

function stripJsCommentsAndBlankLines(code) {
  let out = "";
  let i = 0;
  const n = code.length;
  let state = "normal"; // normal | sq | dq | bt | rx | line_comment | block_comment
  let rxInClass = false;
  let templateBraceDepth = 0;
  const btStack = [];
  let lastNonWs = "";

  while (i < n) {
    const c = code[i];
    const next = code[i + 1];

    if (state === "line_comment") {
      if (c === "\n") {
        out += "\n";
        state = "normal";
      }
      i++;
      continue;
    }

    if (state === "block_comment") {
      if (c === "*" && next === "/") {
        i += 2;
        state = "normal";
      } else {
        i++;
      }
      continue;
    }

    if (state === "sq" || state === "dq") {
      out += c;
      if (c === "\\") {
        if (i + 1 < n) { out += next; i += 2; continue; }
      } else if ((state === "sq" && c === "'") || (state === "dq" && c === '"')) {
        state = "normal";
        lastNonWs = c;
      }
      i++;
      continue;
    }

    if (state === "rx") {
      out += c;
      if (c === "\\") {
        if (i + 1 < n) { out += next; i += 2; continue; }
      } else if (c === "[") {
        rxInClass = true;
      } else if (c === "]") {
        rxInClass = false;
      } else if (c === "/" && !rxInClass) {
        state = "normal";
        lastNonWs = "/";
      }
      i++;
      continue;
    }

    if (state === "bt") {
      out += c;
      if (c === "\\") {
        if (i + 1 < n) { out += next; i += 2; continue; }
      } else if (c === "$" && next === "{") {
        out += "{";
        i += 2;
        btStack.push(templateBraceDepth);
        templateBraceDepth = 1;
        state = "normal";
        lastNonWs = "{";
        continue;
      } else if (c === "`") {
        state = "normal";
        lastNonWs = "`";
      }
      i++;
      continue;
    }

    // normal state
    if (btStack.length > 0) {
      if (c === "{") templateBraceDepth++;
      else if (c === "}") {
        templateBraceDepth--;
        if (templateBraceDepth === 0) {
          out += c;
          i++;
          templateBraceDepth = btStack.pop();
          state = "bt";
          continue;
        }
      }
    }

    if (c === "'") { state = "sq"; out += c; i++; continue; }
    if (c === '"') { state = "dq"; out += c; i++; continue; }
    if (c === "`") { state = "bt"; out += c; i++; continue; }

    if (c === "/" && next === "/") {
      state = "line_comment";
      i += 2;
      continue;
    }

    if (c === "/" && next === "*") {
      state = "block_comment";
      i += 2;
      continue;
    }

    if (c === "/" && (lastNonWs === "" || "(=,:;!&|?{}[+~^\n".includes(lastNonWs) || /\b(return|case|throw|typeof|void|delete|in|of|else)$/.test(out.slice(-10).trim()))) {
      state = "rx";
      rxInClass = false;
      out += c;
      i++;
      continue;
    }

    out += c;
    if (!/\s/.test(c)) lastNonWs = c;
    i++;
  }

  // Collapse leading indentation & empty lines
  return out
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .join("\n");
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function build() {
  if (fs.existsSync(DIST)) {
    fs.rmSync(DIST, { recursive: true, force: true });
  }
  fs.mkdirSync(DIST, { recursive: true });

  // 1. Bundle & minify JS
  const chunks = [];
  for (const rel of JS_FILES) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) {
      console.warn("Skipping missing JS file:", rel);
      continue;
    }
    const raw = fs.readFileSync(full, "utf8");
    chunks.push(stripJsCommentsAndBlankLines(raw));
  }
  const bundleJs = chunks.join("\n;\n");
  const outJs = path.join(DIST, "app.min.js");
  fs.writeFileSync(outJs, bundleJs, "utf8");

  // Validate syntax of bundled JS
  execSync(`node --check "${outJs}"`, { stdio: "inherit" });

  // 1b. Emit pyq-drive-data.js separately for lazy-loading
  const pyqSrc = path.join(ROOT, "js/pyq-drive-data.js");
  if (fs.existsSync(pyqSrc)) {
    fs.writeFileSync(path.join(DIST, "pyq-drive-data.js"), stripJsCommentsAndBlankLines(fs.readFileSync(pyqSrc, "utf8")), "utf8");
  }

  // 2. Minify CSS
  const cssPath = path.join(ROOT, "css", "styles.css");
  if (fs.existsSync(cssPath)) {
    const css = fs.readFileSync(cssPath, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\s+/g, " ")
      .replace(/\s*([{}:;,])\s*/g, "$1")
      .trim();
    fs.writeFileSync(path.join(DIST, "styles.min.css"), css, "utf8");
  }

  // 3. Generate dist/index.html pointing only to styles.min.css and app.min.js
  let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const ver = Date.now().toString(36);
  html = html.replace(/<link rel="stylesheet" href="css\/styles\.css[^"]*">/, `<link rel="stylesheet" href="styles.min.css?v=${ver}">`);
  html = html.replace(/<!-- Scripts in proper dependency order -->[\s\S]*?<\/body>/, `<script src="app.min.js?v=${ver}"></script>\n</body>`);
  fs.writeFileSync(path.join(DIST, "index.html"), html, "utf8");

  // 4. Copy static assets & PWA files
  copyDir(path.join(ROOT, "assets"), path.join(DIST, "assets"));
  copyDir(path.join(ROOT, "pyq"), path.join(DIST, "pyq"));
  ["manifest.webmanifest", "sw.js"].forEach((f) => {
    const src = path.join(ROOT, f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DIST, f));
  });

  console.log(`Build complete -> dist/app.min.js (${Math.round(bundleJs.length / 1024)} KB)`);
}

build();
