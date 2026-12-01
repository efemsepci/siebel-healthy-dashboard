const { exec, execAsync } = require("../utils/execHelper");

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getComponents(namespace, ortam) {
  const safeNs = namespace.replace(/[^a-zA-Z0-9-]/g, "");

  let password = "SADMIN";

  if (namespace === "siebel-fixed-test") {
    password = "QWE123";
  }
  if (namespace === "siebel-fixed-hot") {
    password = "sadmin_2025";
  }
  if (namespace === "siebel-fixed-reg") {
    password = "ASD321";
  }

  const srvrmgrCmd = `oc exec siebel-ses-0 -n ${safeNs} -- /bin/sh -c "cd /siebel/mde/siebsrvr/ && . ./siebenv.sh && srvrmgr /e ENT /g cgw-ent.turktelekom.com.tr:8888 /u SADMIN /p ${password} /c 'list comp show SV_NAME,CC_ALIAS,CP_DISP_RUN_STATE'"`;
  //sabit hot p=sadmin_2025
  //sabit test p=QWE123
  //sabit reg p=ASD321
  return new Promise((resolve, reject) => {
    exec(
      srvrmgrCmd,
      { maxBuffer: 1024 * 1024 * 10 },
      (error, stdout, stderr) => {
        if (error) {
          return reject(new Error(stderr || error.message));
        }

        if (!stdout || stdout.trim() === "") {
          return resolve({
            warning: "stdout boş döndü",
            stderr,
          });
        }

        const lines = stdout
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);

        const components = lines
          .filter(
            (line) => !line.startsWith("SV_NAME") && !line.startsWith("---"),
          )
          .map((line) => {
            const parts = line.split(/\s+/);

            if (parts.length < 3) return null;

            const svName = parts[0];
            const alias = parts[1];
            const status = parts.slice(2).join(" ");

            return {
              svName,
              alias,
              status,
              reason: ["Online", "Running"].includes(status) ? "" : `Siebel Component Manager çalışma durumu: ${status}`,
              raw: line,
            };
          })
          .filter(Boolean);

        resolve({
          count: components.length,
          components,
        });
      },
    );
  });
}

async function restartComponent(namespace, alias, status, svName) {
  if (!["Online", "Running"].includes(status)) {
    throw new Error(
      `Sadece Online veya Running durumundaki componentler restart edilebilir. Mevcut durum: ${status}`,
    );
  }

  const safeNs = namespace.replace(/[^a-zA-Z0-9-]/g, "");
  const safeAlias = alias.replace(/[^a-zA-Z0-9_]/g, "");
  const safeSvName = svName.replace(/[^a-zA-Z0-9_-]/g, "");

  if (!safeNs || !safeAlias || !safeSvName) {
    throw new Error("Namespace, component alias veya SV_NAME geçersiz.");
  }

  const baseCmd = `oc exec siebel-ses-0 -n ${safeNs} -- /bin/sh -c "cd /siebel/mde/siebsrvr/ && . ./siebenv.sh && srvrmgr /e ENT /g cgw-ent.turktelekom.com.tr:8888 /u SADMIN /p SADMIN /c`;

  const killCmd = `${baseCmd} 'kill comp ${safeAlias} for server ${safeSvName}'"`;

  const startCmd = `${baseCmd} 'startup comp ${safeAlias} for server ${safeSvName}'"`;

  const killResult = await execAsync(killCmd, {
    maxBuffer: 1024 * 1024 * 10,
  });

  await wait(3000);

  const startResult = await execAsync(startCmd, {
    maxBuffer: 1024 * 1024 * 10,
  });

  return {
    success: true,
    message: `${safeAlias} (${safeSvName}) başarıyla restart edildi.`,
    killOutput: killResult.stdout,
    startOutput: startResult.stdout,
  };
}

async function run(cmd) {
  console.log(cmd);

  return await execAsync(cmd, {
    maxBuffer: 1024 * 1024 * 10,
  });
}

async function waitForReplicas(namespace, stsName, replicaCount) {
  while (true) {
    const { stdout } = await run(
      `oc get sts ${stsName} -n ${namespace} -o json`,
    );

    const data = JSON.parse(stdout);

    const ready = data.status.readyReplicas || 0;

    console.log(`${stsName} ReadyReplicas=${ready}`);

    if (ready === replicaCount) {
      break;
    }

    await wait(5000);
  }
}

async function getReplicaCount(namespace, stsName) {
  const result = await run(
    `oc get sts ${stsName} -n ${namespace} -o jsonpath={.spec.replicas}`,
  );

  return Number(result.stdout.trim());
}

async function restartEnvironment(namespace) {
  const safeNs = namespace.replace(/[^a-zA-Z0-9-]/g, "");

  console.log("===== ENVIRONMENT RESTART START =====");

  // Mevcut replica sayılarını sakla
  const replicas = {
    sai: await getReplicaCount(safeNs, "siebel-sai"),
    ses: await getReplicaCount(safeNs, "siebel-ses"),
    cgw: await getReplicaCount(safeNs, "siebel-cgw"),
  };

  // DOWN
  await run(`oc scale sts siebel-sai --replicas=0 -n ${safeNs}`);
  await waitForReplicas(safeNs, "siebel-sai", 0);

  await run(`oc scale sts siebel-ses --replicas=0 -n ${safeNs}`);
  await waitForReplicas(safeNs, "siebel-ses", 0);

  await run(`oc scale sts siebel-cgw --replicas=0 -n ${safeNs}`);
  await waitForReplicas(safeNs, "siebel-cgw", 0);

  console.log("Tüm StatefulSetler durduruldu.");

  // UP (eski replica sayılarına dön)
  await run(`oc scale sts siebel-cgw --replicas=${replicas.cgw} -n ${safeNs}`);
  await waitForReplicas(safeNs, "siebel-cgw", replicas.cgw);
  await sleep(20000);

  await run(`oc scale sts siebel-ses --replicas=${replicas.ses} -n ${safeNs}`);
  await waitForReplicas(safeNs, "siebel-ses", replicas.ses);
  await sleep(20000);

  await run(`oc scale sts siebel-sai --replicas=${replicas.sai} -n ${safeNs}`);
  await waitForReplicas(safeNs, "siebel-sai", replicas.sai);

  console.log("===== ENVIRONMENT RESTART FINISH =====");

  return {
    success: true,
    message: "Ortam başarıyla restart edildi.",
  };
}

module.exports = {
  getComponents,
  restartComponent,
  restartEnvironment,
};
