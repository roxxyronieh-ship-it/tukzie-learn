const HUB_PAGES = [
  { label: "Home", href: "index.html" },
  { label: "Live Status", href: "live.html" },
  { label: "Datasets", href: "datasets.html" },
  { label: "Labs", href: "labs.html" },
  { label: "Digital Twins", href: "digital-twins.html" },
  { label: "Safety & Ethics", href: "safety.html" },
  { label: "About 2026 Projects", href: "about.html" }
];

window.TUKZIE_VEHICLE = {
  model: "UCT Electric Three-Wheeler (72 V Platform)",
  curbMassKg: 350,
  ratedPayloadKg: 500,
  batteryVoltageV: 72,
  batteryCapacityAh: 100,
  batteryEnergyWh: 7200,
  motorPowerW: 3000,
  maxRangeKm: 70,
  fixedAvgSpeedKmh: 35
};

window.TUKZIE_MOCK = {
  meta: {
    status: "delayed",
    statusLabel: "Delayed (Mock Data)",
    lastUpdate: "14:20 SAST",
    apiTarget: "/api/v1/telemetry/live (Week 3 D3 Read-Only API)"
  },
  livePacket: {
    bSOC: 81,
    bVoltage: 73.4,
    bTemp: 28.5,
    bCurrent: 14.2,
    bFault: "0 (OK)",
    throttle: 0,
    brake: 100,
    lever: "neutral",
    fRadar: 3.45,
    bRadar: 2.10,
    cImu: { pitch: 0.4, roll: -0.2 },
    rImu: { pitch: 0.3, roll: -0.1 },
    light: 640,
    rain: 0.0
  },
  datasets: [
    {
      id: "ds-battery",
      title: "1. Battery Pack State of Charge & Voltage",
      schemaFields: "bSOC (%), bVoltage (V), bCurrent (A)",
      subsystem: "72V 100Ah LiFePO4 Pack",
      sampleRate: "1 Hz (Simulated)",
      unit: "% SoC",
      summary: "Pack discharge curve across a 12 km UCT Upper Campus to Observatory loop.",
      labels: ["0 km", "2 km", "4 km", "6 km", "8 km", "10 km", "12 km"],
      values: [95, 92, 89, 87, 85, 83, 81]
    },
    {
      id: "ds-traction",
      title: "2. Throttle Demand vs. Battery Current Draw",
      schemaFields: "throttle (%), brake (%), bCurrent (A), lever",
      subsystem: "3.0 kW Traction Drive",
      sampleRate: "5 Hz (Simulated)",
      unit: "Amps (A)",
      summary: "DC bus current response during hill-start acceleration and braking.",
      labels: ["0s", "10s", "20s", "30s", "40s", "50s", "60s"],
      values: [2.5, 28.0, 41.5, 34.0, 18.5, 4.0, 2.2]
    },
    {
      id: "ds-thermal",
      title: "3. Battery Core Temperature Profile",
      schemaFields: "bTemp (°C), bFault",
      subsystem: "Thermal & BMS Monitoring",
      sampleRate: "0.2 Hz (Simulated)",
      unit: "°C",
      summary: "Pack core temperature rise during a 30-minute continuous test run.",
      labels: ["0m", "5m", "10m", "15m", "20m", "25m", "30m"],
      values: [24.0, 25.5, 27.0, 28.2, 29.1, 28.8, 28.5]
    },
    {
      id: "ds-imu-radar",
      title: "4. Chassis Pitch/Roll & Obstacle Radar",
      schemaFields: "cImu, rImu, fRadar (m), bRadar (m)",
      subsystem: "IMU & Proximity Sensors",
      sampleRate: "10 Hz (Reference Log)",
      unit: "Pitch (°)",
      summary: "Front and rear IMU pitch angle across campus speed bumps and slopes.",
      labels: ["Bay", "Ramp", "Bump 1", "Avenue", "Bump 2", "Slope"],
      values: [0.3, 4.2, 2.8, 0.5, 3.1, 5.4]
    },
    {
      id: "ds-ambient",
      title: "5. Ambient Light & Weather Telemetry",
      schemaFields: "light (lux), rain",
      subsystem: "Environmental Sensors",
      sampleRate: "1 Hz (Simulated)",
      unit: "lux",
      summary: "Daylight intensity log used to correlate solar visibility and surface state.",
      labels: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00"],
      values: [410, 580, 790, 920, 860, 640]
    }
  ]
};

// ---- Week 3: D3 API configuration ----
const USE_API = false; // Keep false for live.html until D3 provides /api/v1/telemetry/live
const API_BASE = "http://196.24.145.201:8000";
const LIVE_PATH = "/api/v1/telemetry/live";
const API_TOKEN =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdHVkZW50MSIsInJvbGUiOiJzdHVkZW50IiwiZXhwIjoxNzk2ODk3OTY2fQ.8P0rLEGsTwNVrhImpDGoEaR9mtkgrn17AAPTUYO-Ywl";

// Connect DS2 (Battery) while leaving the other 4 datasets on mock data
const DS2_CONFIG = {
  catalogPath: "/api/v1/datasets",
  dataPath: "/api/v1/datasets/DS2/data",
  packagePath: "/api/v1/datasets/DS2/package"
};

async function fetchJSON(path) {
  const url = path.startsWith("http") || path.startsWith("./") ? path : API_BASE + path;
  const headers = url.startsWith(API_BASE) && API_TOKEN
    ? { Authorization: `Bearer ${API_TOKEN}` }
    : {};
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

async function getLiveStatus() {
  if (!USE_API) {
    return { ok: true, source: "mock", data: window.TUKZIE_MOCK.livePacket };
  }
  try {
    const json = await fetchJSON(LIVE_PATH);
    return { ok: true, source: "api", data: json };
  } catch (err) {
    console.error("Live status failed:", err);
    return { ok: false, source: "api", error: "Live data unavailable right now." };
  }
}

async function getDatasets() {
  const baseList = window.TUKZIE_DATASETS || window.TUKZIE_MOCK.datasets || [];
  let connectedCount = 0;

  const merged = await Promise.all(
    baseList.map(async (ds) => {
      const isBattery = ds.id === "battery" || ds.id === "ds-battery" || ds.id === "DS2";
      if (!isBattery) {
        return { ...ds, source: "mock" };
      }

      try {
        const [dataRes, catalogRes] = await Promise.all([
          fetchJSON(DS2_CONFIG.dataPath),
          fetchJSON(DS2_CONFIG.catalogPath).catch(() => null)
        ]);

        const catalogList = Array.isArray(catalogRes)
          ? catalogRes
          : (catalogRes?.datasets || []);
        const ds2Meta = catalogList.find((item) => item.id === "DS2") || {};

        const normalizedRows = (dataRes.rows || []).map((r) => ({
          ...r,
          t: r.time_utc || r.t
        }));

        connectedCount++;
        return {
          ...ds,
          source: "api",
          badge: `DS2 Recorded (${dataRes.row_count || normalizedRows.length} rows)`,
          columns: [
            "t",
            "soc_pct",
            "pack_voltage_v",
            "pack_current_a",
            "temp_1_c",
            "temp_2_c",
            "temp_3_c",
            "bms_age_s"
          ],
          units: ["UTC", "%", "V", "A", "°C", "°C", "°C", "s"],
          chartKeys: ["pack_voltage_v", "pack_current_a"],
          rows: normalizedRows,
          filename: "DS2.zip",
          packagePath: DS2_CONFIG.packagePath,
          sampleRate: ds2Meta.sample_rate || ds.sampleRate || "1 Hz",
          limitations: ds2Meta.licence ? `Licence: ${ds2Meta.licence}` : ds.limitations,
          sha256: ds2Meta.sha256 || ds2Meta.checksum || ds.sha256
        };
      } catch (err) {
        console.error("DS2 fetch failed:", err);
        return {
          ...ds,
          source: "mock",
          loadError: "Could not reach DS2 API; showing mock data."
        };
      }
    })
  );

  return {
    ok: true,
    source: connectedCount > 0 ? "api" : "mock",
    connectedCount,
    data: merged
  };
}

// Week 2 Local Student Account Registry (pre-seeded with demo student account)
const ACCOUNTS_KEY = "tukzie_student_accounts_v2";

function hashToken(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function getStudentAccounts() {
  try {
    const saved = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
    if (saved && typeof saved === "object") return saved;
  } catch {}
  return {};
}

function saveStudentAccount(username, password, email) {
  const key = username.trim().toLowerCase();
  const accounts = getStudentAccounts();
  accounts[key] = {
    verifier: hashToken(`${key}:${password}`),
    email: (email || `${key}@myuct.ac.za`).trim().toLowerCase()
  };
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function getStudentSession() {
  try {
    return JSON.parse(sessionStorage.getItem("tukzie_student_user"));
  } catch {
    return null;
  }
}

function setStudentSession(username) {
  sessionStorage.setItem(
    "tukzie_student_user",
    JSON.stringify({ username: username.trim(), role: "student" })
  );
}

function clearStudentSession() {
  sessionStorage.removeItem("tukzie_student_user");
}

// Enforce login.html as the first page before entering Home or any portal
const isAuthPage = document.body.dataset.authPage === "true";
if (!isAuthPage && !getStudentSession()) {
  window.location.replace("login.html");
}

document.addEventListener("DOMContentLoaded", () => {
  if (isAuthPage) return;

  const pageTitle = document.body.dataset.pageTitle || "Tukzie Learn";
  const currentFile = window.location.pathname.split("/").pop() || "index.html";
  const headerTarget = document.getElementById("shared-chrome");

  if (headerTarget) {
    const navItems = HUB_PAGES.map(p => {
      const active = currentFile === p.href ? "active" : "";
      return `<li><a href="${p.href}" class="${active}">&rarr; ${p.label}</a></li>`;
    }).join("");

    headerTarget.innerHTML = `
      <header class="topbar">
        <button id="hubToggleBtn" class="hub-btn" aria-expanded="false">Tukzie hub &#9662;</button>
        <span class="page-title">${pageTitle}</span>
        <button id="logOutBtn" class="signout-btn" type="button">Log Out</button>
      </header>
      <nav id="hubDrawer" class="hub-drawer" aria-label="Tukzie Hub Navigation">
        <div class="hub-header">
          <span>Tukzie Hub — Select Portal</span>
        </div>
        <ul class="hub-links">${navItems}</ul>
      </nav>
      <div class="status-strip">
        <span>Telemetry: <span class="badge ${USE_API ? "live" : window.TUKZIE_MOCK.meta.status}">${USE_API ? "Delayed (D3 API)" : window.TUKZIE_MOCK.meta.statusLabel}</span></span>
        <span>Updated: <strong>${window.TUKZIE_MOCK.meta.lastUpdate}</strong> &bull; GPS &amp; Controls Disabled</span>
      </div>
    `;

    const hubBtn = document.getElementById("hubToggleBtn");
    const hubDrawer = document.getElementById("hubDrawer");
    const logOutBtn = document.getElementById("logOutBtn");

    hubBtn?.addEventListener("click", () => {
      const isOpen = hubDrawer.classList.toggle("open");
      hubBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
    logOutBtn?.addEventListener("click", () => {
      clearStudentSession();
      window.location.href = "login.html";
    });
  }
});
