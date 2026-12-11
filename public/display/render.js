// Display screen specs (data -> JSON spec for json-to-tag).
import { el, badge, formatTime } from "../shared/dom.js";

export const currentSpec = (current) => {
    if (!current) {
        return [
            el("div", "Now serving", ["label"]),
            el("div", "Please wait for your number to be called", ["idle"])
        ];
    }
    const when = current.status === "Completed" ? current.completedAt : current.calledAt;
    return [
        el("div", "Now serving", ["label"]),
        el("div", current.pk, ["number"], { id: "current-number" }),
        el("div", current.name, ["patient"], { id: "current-name" }),
        el("div", null, ["status"], null, [badge(current.status)]),
        el("div", `${current.status === "Completed" ? "Completed" : "Called"} at ${formatTime(when)}`, ["time"])
    ];
};

const queueItem = (a) =>
    el("li", null, null, null, [el("span", a.pk, ["q-no"]), el("span", a.name)]);

const list = (items, emptyText) =>
    items.length ? items.map(queueItem) : [el("li", emptyText, ["none"])];

export const queueSpec = (appointments) =>
    list(appointments.filter((a) => a.status === "Waiting").slice(0, 5), "Nobody waiting");

export const doneSpec = (appointments) =>
    list(
        appointments
            .filter((a) => a.status === "Completed")
            .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""))
            .slice(0, 3),
        "None yet"
    );
