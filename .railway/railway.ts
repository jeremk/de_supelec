// Railway project as code: https://docs.railway.com/infrastructure-as-code
// Railway does not read this file when it deploys. .github/workflows/railway-config.yml
// does it: a pull request that changes this folder gets the plan as a comment, and every
// push to main applies the file to production before the game is deployed. A setting
// changed in the dashboard and not here is reverted by the next push to main.
//
// PR environments are a project setting this file cannot express. They are
// switched on in Railway: Project Settings > Environments > PR Environments.
import { defineRailway, github, preserve, project, service } from "railway/iac";

export default defineRailway(() => {
  const game = service("game", {
    // checkSuites is "Wait for CI" in the dashboard.
    source: github("tainmar/de_supelec", { branch: "main", checkSuites: true }),
    build: { builder: "RAILPACK" },
    // sleepApplication is "Serverless" in the dashboard.
    deploy: { sleepApplication: true },
    // Rooms live in the server's memory: with a second replica, players who
    // join the same code could land on different servers.
    replicas: { "europe-west4-drams3a": 1 },
    // Only checked: "railway config" cannot add, change or remove a custom domain. If this
    // one is missing on Railway, the workflow fails: add it in the dashboard, or delete
    // this line. The generated *.up.railway.app domain is not declared here.
    domains: [{ domain: "supelec.procrastination.land", port: 8080 }],
    env: { NODE_ENV: preserve() },
  });

  return project("de_supelec", {
    id: "c6cd6f32-5f43-46e1-bde3-ca7f23fb418c",
    resources: [game],
  });
});
