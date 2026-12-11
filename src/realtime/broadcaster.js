// WebSocket hub. Browsers never send commands over the socket: all changes go
// through the REST API, and the server pushes the result to every open screen.
//
// Messages are JSON with a "type" field, which is what ws-primitive-bindings
// routes on in the browser:
//   { type: "state",  payload: { appointments, current } }  full snapshot
//   { type: "called", payload: { appointment, recall } }    play sound + announce
import { WebSocketServer } from "ws";
import { getState } from "../store/appointments.js";

let wss = null;

const send = (socket, type, payload) => {
    if (socket.readyState === socket.OPEN) {
        socket.send(JSON.stringify({ type, payload }));
    }
};

export const broadcast = (type, payload) => {
    if (!wss) return;
    for (const client of wss.clients) send(client, type, payload);
};

export const broadcastState = () => broadcast("state", getState());

export const attachRealtime = (httpServer) => {
    wss = new WebSocketServer({ server: httpServer, path: "/ws" });

    wss.on("connection", (socket) => {
        // A screen that just opened (or refreshed, or reconnected) gets the
        // full picture straight away. This is how the display recovers the
        // current appointment after a browser refresh.
        send(socket, "state", getState());
    });

    return wss;
};

export const clientCount = () => (wss ? wss.clients.size : 0);
