// Central configuration. Everything that can change between machines lives here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const config = {
    rootDir,
    port: Number(process.env.PORT) || 3000,
    publicDir: path.join(rootDir, "public"),

    // kschema reads these two keys (exact casing matters: DataPath / SchemaPath).
    // DataPath   -> where <table>.json data files are written
    // SchemaPath -> where <table>.json schema files are read from
    // DATA_DIR lets tests point the app at a throwaway folder.
    kschema: {
        DataPath: process.env.DATA_DIR || path.join(rootDir, "data", "tables"),
        SchemaPath: path.join(rootDir, "data", "schemas")
    }
};

// kschema does not create folders, so make sure the data folder exists before
// the first write (fs.writeFileSync would fail otherwise).
fs.mkdirSync(config.kschema.DataPath, { recursive: true });

export default config;
