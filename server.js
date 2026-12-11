// Entry point: one Node.js HTTP server that serves the API, the two web
// interfaces, and the WebSocket endpoint (/ws) on the same port.
import http from "node:http";
import config from "./src/config.js";
import { handleApi } from "./src/http/api.js";
import { serveStatic } from "./src/http/static.js";
import { attachRealtime } from "./src/realtime/broadcaster.js";

const server = http.createServer(async (req, res) => {
    try {
        const { pathname } = new URL(req.url, "http://localhost");

        if (await handleApi(req, res, pathname)) return;
        if (req.method === "GET" && serveStatic(req, res, pathname)) return;

        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
    } catch (err) {
        console.error(err);
        if (!res.headersSent) res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Bad request");
    }
});

attachRealtime(server);

server.listen(config.port, () => {
    console.log(`Appointment system running`);
    console.log(`  Doctor / registration : http://localhost:${config.port}/doctor/`);
    console.log(`  Display screen        : http://localhost:${config.port}/display/`);
    console.log(`  Data file             : ${config.kschema.DataPath}/appointments.json`);
});

export default server;
