// REST API. Each route = one store function + one broadcast so every screen
// (doctor desks and displays) sees the change immediately.
//
//   GET    /api/state                       { appointments, current }
//   GET    /api/appointments                [ ...appointments ]
//   POST   /api/appointments                register { name, mobile }
//   PUT    /api/appointments/:no            edit     { name, mobile }
//   DELETE /api/appointments/:no            delete
//   POST   /api/appointments/:no/call       call (or recall) this appointment
//   POST   /api/appointments/:no/complete   mark the called appointment completed
//   POST   /api/appointments/call-next      call the lowest-numbered Waiting one
import * as store from "../store/appointments.js";
import { AppError } from "../store/appointments.js";
import { broadcast, broadcastState } from "../realtime/broadcaster.js";

const MAX_BODY = 10 * 1024;

const sendJson = (res, status, body) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(body));
};

const readJson = (req) =>
    new Promise((resolve, reject) => {
        let raw = "";
        req.on("data", (chunk) => {
            raw += chunk;
            if (raw.length > MAX_BODY) reject(new AppError(413, "Request body too large"));
        });
        req.on("end", () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                reject(new AppError(400, "Body must be valid JSON"));
            }
        });
        req.on("error", reject);
    });

// After a "call", screens need both the new snapshot and a one-off "called"
// event (the display plays the chime and announcement only on that event).
const afterCall = (result) => {
    broadcastState();
    broadcast("called", result);
    return result;
};

// [method, pattern, handler(params, body)] -> [status, json]
const routes = [
    ["GET", /^\/api\/state$/, () => [200, store.getState()]],
    ["GET", /^\/api\/appointments$/, () => [200, store.list()]],
    ["POST", /^\/api\/appointments$/, (_, body) => {
        const created = store.register(body);
        broadcastState();
        return [201, created];
    }],
    ["POST", /^\/api\/appointments\/call-next$/, () => [200, afterCall(store.callNext())]],
    ["PUT", /^\/api\/appointments\/(\d+)$/, ([no], body) => {
        const updated = store.edit(no, body);
        broadcastState();
        return [200, updated];
    }],
    ["DELETE", /^\/api\/appointments\/(\d+)$/, ([no]) => {
        const deleted = store.remove(no);
        broadcastState();
        return [200, deleted];
    }],
    ["POST", /^\/api\/appointments\/(\d+)\/call$/, ([no]) => [200, afterCall(store.call(no))]],
    ["POST", /^\/api\/appointments\/(\d+)\/complete$/, ([no]) => {
        const done = store.complete(no);
        broadcastState();
        return [200, done];
    }]
];

export const handleApi = async (req, res, pathname) => {
    if (!pathname.startsWith("/api/")) return false;

    const pathMatches = routes.filter(([, pattern]) => pattern.test(pathname));
    if (pathMatches.length === 0) {
        sendJson(res, 404, { error: "Unknown API route" });
        return true;
    }

    const route = pathMatches.find(([method]) => method === req.method);
    if (!route) {
        sendJson(res, 405, { error: `Method ${req.method} not allowed here` });
        return true;
    }

    try {
        const [, pattern, handler] = route;
        const params = pathname.match(pattern).slice(1);
        const body = ["POST", "PUT"].includes(req.method) ? await readJson(req) : {};
        const [status, json] = handler(params, body);
        sendJson(res, status, json);
    } catch (err) {
        const status = err instanceof AppError ? err.status : 500;
        if (status === 500) console.error(err);
        sendJson(res, status, { error: status === 500 ? "Internal server error" : err.message });
    }
    return true;
};
