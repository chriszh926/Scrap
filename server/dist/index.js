import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { coerceSkinId, coerceTrailId } from "@scrapzone/shared";
import { WebSocket, WebSocketServer } from "ws";
import { GAME_TICK_MS, Game } from "./game.js";
import { clientDistDir, createStaticHandler } from "./static.js";
const PORT = Number(process.env.PORT) || 3001;
const game = new Game();
game.initWorld();
const staticRoot = clientDistDir();
const httpServer = http.createServer(createStaticHandler(staticRoot));
const wss = new WebSocketServer({ server: httpServer });
wss.on("connection", (ws) => {
    const socketId = `sock_${Math.random().toString(36).slice(2, 11)}`;
    ws.scrapzoneSid = socketId;
    ws.on("message", (raw) => {
        let msg;
        try {
            msg = JSON.parse(String(raw));
        }
        catch {
            return;
        }
        if (!msg || typeof msg !== "object")
            return;
        const m = msg;
        if (m.type === "hello" && typeof m.name === "string") {
            if (!game.getPlayerBySocket(socketId)) {
                const skin = coerceSkinId(m.skin);
                const trail = coerceTrailId(m.trail);
                const p = game.addPlayer(socketId, m.name, skin, trail);
                ws.send(JSON.stringify({ type: "welcome", id: p.id }));
            }
            return;
        }
        if (m.type === "milestonePick" && typeof m.optionId === "string") {
            game.handleMilestonePick(socketId, m.optionId);
            return;
        }
        if (m.type === "input") {
            const input = {
                type: "input",
                seq: typeof m.seq === "number" ? m.seq : 0,
                w: !!m.w,
                a: !!m.a,
                s: !!m.s,
                d: !!m.d,
                aimAngle: typeof m.aimAngle === "number" ? m.aimAngle : 0,
                shoot: !!m.shoot,
                sprint: !!m.sprint,
                navX: typeof m.navX === "number" ? m.navX : undefined,
                navY: typeof m.navY === "number" ? m.navY : undefined,
            };
            game.handleMessage(socketId, input);
        }
    });
    ws.on("close", () => {
        game.removePlayerBySocket(socketId);
    });
});
setInterval(() => {
    game.tickSim();
    for (const client of wss.clients) {
        const ws = client;
        if (ws.readyState !== WebSocket.OPEN)
            continue;
        const sid = ws.scrapzoneSid;
        const p = sid ? game.getPlayerBySocket(sid) : undefined;
        const world = game.snapshotFor(p);
        ws.send(JSON.stringify({ type: "state", world }));
    }
}, GAME_TICK_MS);
httpServer.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
        console.error(`[scrapzone] Port ${PORT} is already in use. Stop the other process or set PORT=3002.`);
    }
    else {
        console.error(err);
    }
    process.exit(1);
});
httpServer.listen(PORT, () => {
    const indexHtml = path.join(staticRoot, "index.html");
    const hasClient = fs.existsSync(indexHtml);
    console.log(`Scrapzone http://localhost:${PORT}/`);
    console.log(`WebSocket ws://localhost:${PORT}/`);
    if (!hasClient) {
        console.warn("[scrapzone] No client build at client/dist — open http://localhost:5173 with `npm run dev`, or run `npm run build` from repo root.");
    }
});
