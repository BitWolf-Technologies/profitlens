/* global fetch, AbortSignal, console */
import { readFile } from "node:fs/promises";
import YAML from "yaml";
import Ajv2020 from "ajv/dist/2020.js";
const response = await fetch("https://render.com/schema/render.yaml.json", {
  signal: AbortSignal.timeout(30000),
});
if (!response.ok)
  throw new Error(`Render schema fetch failed: ${response.status}`);
const schema = await response.json();
const validate = new Ajv2020({
  strict: false,
  allErrors: true,
  validateFormats: false,
}).compile(schema);
const blueprint = YAML.parse(await readFile("render.yaml", "utf8"));
if (!validate(blueprint)) {
  console.error(validate.errors);
  process.exit(1);
}
console.log(
  "Render Blueprint passes the current official JSON schema. No resources were deployed.",
);
