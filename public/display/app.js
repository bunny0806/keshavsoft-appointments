// Wiring only: JSON bindings + actions -> KeshavSoft binders.
import { bindEvents } from "dom-primitive-bindings";
import domBindings from "./dom-bindings.json" with { type: "json" };
import wsBindings from "./ws-bindings.json" with { type: "json" };
import { domActions, wsActions, render } from "./actions.js";
import { connectRealtime } from "../shared/socket.js";
import api from "../shared/api.js";

// Multiple display screens: open /display/?screen=Reception%20TV on each one.
const screen = new URLSearchParams(location.search).get("screen");
if (screen) document.getElementById("screen-title").textContent = `Now Serving · ${screen}`;

bindEvents("display-app", domBindings, domActions);

const conn = document.getElementById("conn");
connectRealtime({
    bindings: wsBindings,
    actions: wsActions,
    onStatus: (status) => {
        conn.textContent = status === "online" ? "live" : "reconnecting";
        conn.className = `conn ${status}`;
    }
});

api.state().then(render).catch(() => {});
