// End-to-end test of the whole workflow against a real server process.
// Uses only Node built-ins: node:test, fetch and the global WebSocket (Node 22+).
// Run with: npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 3999;
const BASE = `http://localhost:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "appt-test-"));
let server;

const api = async (method, url, body) => {
    const res = await fetch(BASE + url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined
    });
    return { status: res.status, json: await res.json() };
};

// Open a socket and collect messages; resolves once connected.
const openSocket = () =>
    new Promise((resolve, reject) => {
        const socket = new WebSocket(`ws://localhost:${PORT}/ws`);
        const messages = [];
        socket.addEventListener("message", (e) => messages.push(JSON.parse(e.data)));
        socket.addEventListener("open", () => resolve({ socket, messages }));
        socket.addEventListener("error", reject);
    });

const waitFor = async (check, ms = 2000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        const found = check();
        if (found) return found;
        await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error("timed out waiting");
};

before(async () => {
    server = spawn(process.execPath, ["server.js"], {
        env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir },
        stdio: "pipe"
    });
    await new Promise((resolve) => server.stdout.once("data", resolve));
});

after(() => {
    server.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
});

test("register validates input and generates appointment numbers", async () => {
    const bad = await api("POST", "/api/appointments", { name: "Ravi", mobile: "123" });
    assert.equal(bad.status, 400);
    assert.match(bad.json.error, /mobile/);

    const a = await api("POST", "/api/appointments", { name: "Ravi Kumar", mobile: "98765 43210" });
    const b = await api("POST", "/api/appointments", { name: "Anu", mobile: "9123456789" });
    assert.equal(a.status, 201);
    assert.equal(a.json.pk, 1);
    assert.equal(a.json.mobile, "9876543210");
    assert.equal(a.json.status, "Waiting");
    assert.equal(b.json.pk, 2);

    // Saved in the JSON file by kschema
    const file = JSON.parse(fs.readFileSync(path.join(dataDir, "appointments.json"), "utf8"));
    assert.equal(file.length, 2);
});

test("calling pushes state + called events, and refresh recovers current", async () => {
    const display = await openSocket();
    await waitFor(() => display.messages.find((m) => m.type === "state")); // snapshot on connect

    const called = await api("POST", "/api/appointments/1/call");
    assert.equal(called.status, 200);
    assert.equal(called.json.appointment.status, "Called");

    const event = await waitFor(() => display.messages.find((m) => m.type === "called"));
    assert.equal(event.payload.appointment.pk, 1);
    assert.equal(event.payload.appointment.name, "Ravi Kumar");
    display.socket.close();

    // A "refreshed" display: brand new socket gets the current appointment at once.
    const refreshed = await openSocket();
    const state = await waitFor(() => refreshed.messages.find((m) => m.type === "state"));
    assert.equal(state.payload.current.pk, 1);
    assert.equal(state.payload.current.status, "Called");
    refreshed.socket.close();
});

test("call next completes the previous one; complete and status rules", async () => {
    const next = await api("POST", "/api/appointments/call-next");
    assert.equal(next.json.appointment.pk, 2);

    const { json: state } = await api("GET", "/api/state");
    assert.equal(state.appointments.find((a) => a.pk === 1).status, "Completed");
    assert.equal(state.current.pk, 2);

    const cannotDelete = await api("DELETE", "/api/appointments/2");
    assert.equal(cannotDelete.status, 409);

    const done = await api("POST", "/api/appointments/2/complete");
    assert.equal(done.json.status, "Completed");

    const again = await api("POST", "/api/appointments/2/complete");
    assert.equal(again.status, 409);

    const nobody = await api("POST", "/api/appointments/call-next");
    assert.equal(nobody.status, 404);
});

test("edit and delete", async () => {
    const created = await api("POST", "/api/appointments", { name: "Cara", mobile: "9000000000" });
    const edited = await api("PUT", `/api/appointments/${created.json.pk}`, { name: "Cara Dsouza", mobile: "9000000001" });
    assert.equal(edited.json.name, "Cara Dsouza");
    assert.equal(edited.json.status, "Waiting");

    const deleted = await api("DELETE", `/api/appointments/${created.json.pk}`);
    assert.equal(deleted.status, 200);

    const missing = await api("PUT", `/api/appointments/${created.json.pk}`, { name: "X Y", mobile: "9000000001" });
    assert.equal(missing.status, 404);
});
