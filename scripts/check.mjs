import { spawnSync } from "node:child_process";

const npmCli = process.env.npm_execpath;
if (npmCli === undefined) {
  throw new Error("Run the complete gate through npm: npm run check");
}

const audit = process.env.CI
  ? ["audit", "--cache", ".npm-cache", "--registry", "https://registry.npmjs.org"]
  : ["audit", "--cache", ".npm-cache", "--offline"];

const steps = [
  ["run", "lint"],
  ["test"],
  ["run", "verify:example"],
  ["run", "build"],
  audit,
  ["run", "verify:package"],
  ["run", "scan:secrets"],
  ["run", "preflight"],
];

for (const args of steps) {
  console.log(`\n> npm ${args.join(" ")}`);
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    encoding: "utf8",
    stdio: "inherit",
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log("\nMountScribe complete local gate passed.");
