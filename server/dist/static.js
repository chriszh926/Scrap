import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** Built Vite output (repo root/client/dist), two levels up from server/src or server/dist. */
export function clientDistDir() {
    return path.resolve(__dirname, "..", "..", "client", "dist");
}
/** Browsers often cache localhost aggressively; pair with HTML meta + Vite `no-store`. */
const ANTI_CACHE_HEADERS = {
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
    Pragma: "no-cache",
    Expires: "0",
};
function mime(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    switch (ext) {
        case ".html":
            return "text/html; charset=utf-8";
        case ".js":
            return "application/javascript; charset=utf-8";
        case ".css":
            return "text/css; charset=utf-8";
        case ".json":
            return "application/json; charset=utf-8";
        case ".png":
            return "image/png";
        case ".svg":
            return "image/svg+xml";
        case ".ico":
            return "image/x-icon";
        case ".woff2":
            return "font/woff2";
        case ".webp":
            return "image/webp";
        default:
            return "application/octet-stream";
    }
}
function resolvePublicPath(root, urlPath) {
    const raw = (urlPath.split("?")[0] || "/").replace(/^\/+/, "");
    const segments = raw.split("/").filter((s) => s && s !== ".");
    if (segments.some((s) => s === ".."))
        return null;
    const rel = segments.length === 0 ? "index.html" : path.join(...segments);
    const abs = path.resolve(root, rel);
    if (!abs.startsWith(root))
        return null;
    return abs;
}
/**
 * Serves `client/dist` so `npm run build && npm start` opens the game at http://localhost:PORT.
 */
export function createStaticHandler(root) {
    return (req, res) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
            res.writeHead(405);
            res.end();
            return;
        }
        const target = resolvePublicPath(root, req.url ?? "/");
        if (!target) {
            res.writeHead(403);
            res.end();
            return;
        }
        const sendFile = (file) => {
            fs.stat(file, (err, st) => {
                if (err || !st.isFile()) {
                    const indexHtml = path.join(root, "index.html");
                    fs.readFile(indexHtml, (e2, html) => {
                        if (e2) {
                            res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
                            res.end("Client not built. From repo root run: npm run build\nThen refresh.");
                            return;
                        }
                        res.writeHead(200, {
                            "Content-Type": "text/html; charset=utf-8",
                            ...ANTI_CACHE_HEADERS,
                        });
                        res.end(req.method === "HEAD" ? undefined : html);
                    });
                    return;
                }
                const headers = {
                    "Content-Type": mime(file),
                    ...ANTI_CACHE_HEADERS,
                };
                res.writeHead(200, headers);
                if (req.method === "HEAD") {
                    res.end();
                    return;
                }
                fs.createReadStream(file).pipe(res);
            });
        };
        sendFile(target);
    };
}
