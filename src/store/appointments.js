// Appointment store: every read and write of the JSON file goes through
// KeshavSoft's kschema (file-based JSON database). This module only adds the
// business rules (who can be called, what "current" means).
import { kschema } from "@keshavsoft/kschema";
import config from "../config.js";

kschema.loadConfig(config.kschema);

// "appointments" -> data/schemas/appointments.json (rules) + data/tables/appointments.json (rows)
const table = kschema.table("appointments");

export const STATUS = Object.freeze({
    WAITING: "Waiting",
    CALLED: "Called",
    COMPLETED: "Completed"
});

// Error that carries an HTTP status, so the router can answer 400/404/409.
export class AppError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const now = () => new Date().toISOString();

// kschema throws plain Errors when a schema rule fails (pattern, length, enum).
// Turn those into 400 Bad Request with a readable message.
const runKschema = (fn) => {
    try {
        return fn();
    } catch (err) {
        throw new AppError(400, err.message.replace(/^Insert failed \[\w+\]: /, ""));
    }
};

const cleanInput = ({ name, mobile } = {}) => ({
    name: String(name ?? "").trim().replace(/\s+/g, " "),
    mobile: String(mobile ?? "").replace(/[\s-]/g, "")
});

// ---------- read ----------

export const list = () =>
    table.query.findAll().sort((a, b) => a.pk - b.pk);

const getOrThrow = (no) => {
    const row = table.query.findByPk(Number(no));
    if (!row) throw new AppError(404, `Appointment ${no} not found`);
    return row;
};

// The "current" appointment is the one called most recently. Its status can be
// Called or (after the doctor finishes) Completed, so the display can show the
// latest status of the person on screen.
export const getCurrent = (rows = list()) =>
    rows
        .filter((r) => r.calledAt)
        .sort((a, b) => b.calledAt.localeCompare(a.calledAt) || b.pk - a.pk)[0] ?? null;

export const getState = () => {
    const appointments = list();
    return { appointments, current: getCurrent(appointments) };
};

// ---------- create ----------

export const register = (input) => {
    const { name, mobile } = cleanInput(input);

    // insertWithChecks: generates pk = max(pk) + 1 (our appointment number),
    // applies defaultValue, then validates every column against the schema.
    return runKschema(() =>
        table.mutate.insertWithChecks({
            name,
            mobile,
            status: STATUS.WAITING,
            createdAt: now(),
            calledAt: null,
            completedAt: null
        })
    );
};

// ---------- update ----------

// kschema's updateWithChecks validates only the object it receives, so we
// always pass the full merged row (otherwise required fields look missing).
const save = (row, changes) =>
    runKschema(() => table.mutate.updateWithChecks(row.pk, { ...row, ...changes }));

export const edit = (no, input) => {
    const row = getOrThrow(no);
    return save(row, cleanInput(input));
};

export const call = (no) => {
    const row = getOrThrow(no);

    if (row.status === STATUS.COMPLETED) {
        throw new AppError(409, `Appointment ${row.pk} is already completed`);
    }

    // Single doctor queue: calling someone new finishes whoever was on screen.
    for (const other of list()) {
        if (other.status === STATUS.CALLED && other.pk !== row.pk) {
            save(other, { status: STATUS.COMPLETED, completedAt: now() });
        }
    }

    const recall = row.status === STATUS.CALLED;
    const appointment = save(row, { status: STATUS.CALLED, calledAt: now() });
    return { appointment, recall };
};

export const callNext = () => {
    const next = list().find((r) => r.status === STATUS.WAITING);
    if (!next) throw new AppError(404, "Nobody is waiting");
    return call(next.pk);
};

export const complete = (no) => {
    const row = getOrThrow(no);
    if (row.status !== STATUS.CALLED) {
        throw new AppError(409, `Only a called appointment can be completed (it is ${row.status})`);
    }
    return save(row, { status: STATUS.COMPLETED, completedAt: now() });
};

// ---------- delete ----------

export const remove = (no) => {
    const row = getOrThrow(no);
    if (row.status === STATUS.CALLED) {
        throw new AppError(409, "Complete this appointment before deleting it");
    }
    // kschema's delete compares with ===, so pass the number, not the URL string.
    return table.mutate.deleteWithChecks(row.pk);
};
