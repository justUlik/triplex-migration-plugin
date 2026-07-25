import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pluginDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(pluginDir, "..");

const sourceMainPath = path.join(pluginDir, "src", "main.template.js");
const sourceUiPath = path.join(pluginDir, "src", "ui.html");
const migrationMapPath = path.join(projectRoot, "output", "migration-map.simple.json");
const registryPath = path.join(pluginDir, "component-registry.json");
const distDir = path.join(pluginDir, "dist");

const [mainTemplate, uiHtml, migrationMap, componentRegistry] = await Promise.all([
  readFile(sourceMainPath, "utf8"),
  readFile(sourceUiPath, "utf8"),
  readJson(migrationMapPath),
  readJson(registryPath)
]);

const mainJs = mainTemplate
  .replace("__MIGRATION_MAP__", JSON.stringify(migrationMap, null, 2))
  .replace("__COMPONENT_REGISTRY__", JSON.stringify(componentRegistry, null, 2));

await mkdir(distDir, { recursive: true });
await Promise.all([
  writeFile(path.join(distDir, "main.js"), mainJs, "utf8"),
  writeFile(path.join(distDir, "ui.html"), uiHtml, "utf8")
]);

console.log("Pixso plugin built:");
console.log(`- ${path.relative(projectRoot, path.join(distDir, "main.js"))}`);
console.log(`- ${path.relative(projectRoot, path.join(distDir, "ui.html"))}`);

async function readJson(filePath) {
  const content = await readFile(filePath, "utf8");
  return JSON.parse(content);
}
