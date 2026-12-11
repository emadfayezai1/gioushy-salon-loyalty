// Points the generated Worker config at the preview database.
// Only the preview project runs this; the production build never does.
import {readFileSync, writeFileSync} from "node:fs";

const path = "dist/server/wrangler.json";
const config = JSON.parse(readFileSync(path, "utf8"));
const id = process.env.PREVIEW_D1_ID || "164570aa-d7f5-42cc-90b7-3ea216599c91";
config.d1_databases = [{binding: "DB", database_name: "gioushy-preview", database_id: id}];
writeFileSync(path, JSON.stringify(config, null, 2));
console.log("preview config: DB ->", config.d1_databases[0].database_name);
