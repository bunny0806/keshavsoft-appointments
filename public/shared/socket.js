// Realtime connection using KeshavSoft's ws-primitive-bindings.
// bindings (JSON) say WHICH message type goes to WHICH action; actions (JS)
// say WHAT to do. bindWs() wires them onto the browser's native WebSocket and
// parses JSON / routes by the "type" field for us.
//
// This wrapper only adds automatic reconnection: when the socket closes we
// open a new one and bind it again. The server sends a full "state" snapshot
// on every new connection, so screens recover after refresh or network loss.
import { bindWs } from "ws-primitive-bindings";

export const connectRealtime = ({ bindings, actions, onStatus = () => {} }) => {
    let retryMs = 1000;

    const open = () => {
        const protocol = location.protocol === "https:" ? "wss" : "ws";
        const socket = new WebSocket(`${protocol}://${location.host}/ws`);

        bindWs(socket, bindings, actions);

        socket.addEventListener("open", () => {
            retryMs = 1000;
            onStatus("online");
        });

        // Browsers fire "error" then "close" when a connection fails, but some
        // runtimes fire only "error", so listen to both and retry once per socket.
        let retryScheduled = false;
        const retry = () => {
            if (retryScheduled) return;
            retryScheduled = true;
            onStatus("offline");
            setTimeout(open, retryMs);
            retryMs = Math.min(retryMs * 2, 10000);
        };
        socket.addEventListener("close", retry);
        socket.addEventListener("error", retry);
    };

    open();
};

export default connectRealtime;
