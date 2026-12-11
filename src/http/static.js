// Minimal static file server (node:fs + node:path, no framework).
//   /...          -> public/...
//   /vendor/<pkg>/... -> node_modules/<pkg>/... for the browser-side KeshavSoft
//                      libraries only (whitelisted, so the rest of node_modules
//                      is never exposed).
import fs from "node:fs";
import path from "node:path";
import config from "../config.js";

const MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8", // needed for `import x from "./a.json" with { type: "json" }`
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon"
};

// Packages the browser imports through the import map in each HTML page.
const VENDOR = [
    "@keshavsoft/json-to-tag",
    "json-traversal",          // runtime dependency of json-to-tag
    "dom-primitive-bindings",
    "ws-primitive-bindings"
];

const nodeModules = path.join(config.rootDir, "node_modules");

// Resolve a URL path inside baseDir; returns null if it tries to escape it.
const safeJoin = (baseDir, urlPath) => {
    const target = path.resolve(baseDir, "." + path.posix.normalize("/" + urlPath));
    return target === baseDir || target.startsWith(baseDir + path.sep) ? target : null;
};

const resolveFile = (pathname) => {
    if (pathname.startsWith("/vendor/")) {
        const rest = pathname.slice("/vendor/".length);
        const pkg = VENDOR.find((name) => rest.startsWith(name + "/"));
        if (!pkg) return null;
        return safeJoin(path.join(nodeModules, pkg), rest.slice(pkg.length));
    }

    let filePath = safeJoin(config.publicDir, pathname);
    if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
    }
    return filePath;
};

export const serveStatic = (req, res, pathname) => {
    // "/doctor" -> "/doctor/" so relative imports inside the page resolve correctly
    if (!path.extname(pathname) && !pathname.endsWith("/")) {
        const dir = safeJoin(config.publicDir, pathname);
        if (dir && fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
            res.writeHead(301, { Location: pathname + "/" });
            res.end();
            return true;
        }
    }

    const filePath = resolveFile(decodeURIComponent(pathname));
    if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return false;

    res.writeHead(200, {
        "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream",
        "Cache-Control": "no-cache"
    });
    fs.createReadStream(filePath).pipe(res);
    return true;
};
