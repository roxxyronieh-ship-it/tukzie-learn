// website/static/learn/mock-data.js
// Single source of deterministic mock telemetry datasets for Tukzie Learn

(function () {
  const START_UTC_MS = Date.parse("2026-12-01T08:00:00Z");

  function utcAt(index, stepSeconds) {
    return new Date(START_UTC_MS + index * stepSeconds * 1000).toISOString();
  }

  // 1. Vibration (1 row per second, 120 rows)
  const vibrationRows = Array.from({ length: 120 }, (_, i) => {
    const rms = +(0.45 + 0.22 * Math.sin(i / 8) + 0.06 * Math.sin(i / 2.3)).toFixed(2);
    const p2p = +(rms * 3.4 + 0.25 * Math.abs(Math.sin(i / 4.5))).toFixed(2);
    return {
      t: utcAt(i, 1),
      rms_mps2: rms,
      p2p_mps2: p2p
    };
  });

  // 2. Battery (1 row per second, 120 rows; 72–74.6 V, negative current on discharge)
  const batteryRows = Array.from({ length: 120 }, (_, i) => {
    const wave = Math.sin(i / 11) + 0.35 * Math.sin(i / 3.7);
    const current = +(-23.5 - 16.8 * wave).toFixed(2);
    const soc = +(84.5 - i * 0.035 + 0.05 * Math.sin(i / 7)).toFixed(2);
    const voltage = +(73.65 + 0.55 * (1 - i / 120) + 0.016 * current + 0.06 * Math.sin(i / 5)).toFixed(2);
    return {
      t: utcAt(i, 1),
      pack_voltage_v: voltage,
      pack_current_a: current,
      soc_pct: soc
    };
  });

  // 3. Distance (1 row per second, 120 rows; measured vs. true range)
  const distanceRows = Array.from({ length: 120 }, (_, i) => {
    const sweep = (1 - Math.cos((2 * Math.PI * i) / 119)) / 2;
    const trueDist = +(0.40 + 4.10 * sweep + 0.08 * Math.sin(i / 3.5)).toFixed(2);
    const rangeRatio = trueDist / 4.5;
    const error = +(0.015 + 0.16 * Math.pow(rangeRatio, 2) + 0.025 * rangeRatio * Math.sin(i / 3)).toFixed(2);
    const measuredDist = +(trueDist + error).toFixed(2);
    return {
      t: utcAt(i, 1),
      measured_distance_m: measuredDist,
      true_distance_m: trueDist
    };
  });

  // 4. Radio link (1 row every 15 s, 120 rows)
  const radioRows = Array.from({ length: 120 }, (_, i) => {
    const fade = Math.sin(i / 14);
    const rssi = +(-78.0 - 14.0 * fade - 3.5 * Math.sin(i / 3.5)).toFixed(2);
    const snr = +(12.5 - 6.5 * fade - 1.4 * Math.cos(i / 4)).toFixed(2);
    const pdr = +(Math.min(100, Math.max(75, 97.2 - 9.0 * Math.max(0, fade) - 1.2 * Math.abs(Math.sin(i / 3))))).toFixed(2);
    return {
      t: utcAt(i, 15),
      rssi_dbm: rssi,
      snr_db: snr,
      pdr_pct: pdr
    };
  });

  // 5. Network outage (1 row per second, 120 rows; store-and-forward buffer)
  let queued = 0;
  const outageRows = Array.from({ length: 120 }, (_, i) => {
    const inOutage = (i >= 35 && i <= 64) || (i >= 90 && i <= 99);
    const linkUp = inOutage ? 0 : 1;
    if (linkUp === 0) {
      queued += 2;
    } else {
      queued = Math.max(0, queued - 5);
    }
    return {
      t: utcAt(i, 1),
      link_up: linkUp,
      queued_records: queued
    };
  });

  window.TUKZIE_DATASETS = [
    {
      id: "vibration",
      title: "Vibration",
      badge: "Mock data",
      filename: "mock_vibration.csv",
      description: "Chassis vertical vibration RMS and peak-to-peak acceleration sampled every 1 s.",
      columns: ["t", "rms_mps2", "p2p_mps2"],
      units: ["UTC", "m/s²", "m/s²"],
      chartKeys: ["rms_mps2", "p2p_mps2"],
      rows: vibrationRows
    },
    {
      id: "battery",
      title: "Battery",
      badge: "Mock data",
      filename: "mock_battery.csv",
      description: "72 V pack voltage, current (negative while discharging, positive while charging), and state of charge (soc_pct included in the CSV download).",
      columns: ["t", "pack_voltage_v", "pack_current_a", "soc_pct"],
      units: ["UTC", "V", "A", "%"],
      chartKeys: ["pack_voltage_v", "pack_current_a"],
      rows: batteryRows
    },
    {
      id: "distance",
      title: "Distance",
      badge: "Mock data",
      filename: "mock_distance.csv",
      description: "Range sensor measured distance versus true object distance, sampled every 1 s.",
      // provisional field names, confirm with B2 before Week 5
      columns: ["t", "measured_distance_m", "true_distance_m"],
      units: ["UTC", "m", "m"],
      chartKeys: ["measured_distance_m", "true_distance_m"],
      rows: distanceRows
    },
    {
      id: "radio_link",
      title: "Radio link",
      badge: "Mock data",
      filename: "mock_radio_link.csv",
      description: "Telemetry link RSSI, signal-to-noise ratio (snr_db, included in the CSV download), and packet delivery ratio sampled every 15 s.",
      columns: ["t", "rssi_dbm", "snr_db", "pdr_pct"],
      units: ["UTC", "dBm", "dB", "%"],
      chartKeys: ["rssi_dbm", "pdr_pct"],
      rows: radioRows
    },
    {
      id: "network_outage",
      title: "Network outage",
      badge: "Mock data",
      filename: "mock_network_outage.csv",
      description: "Link availability flag (1 = up, 0 = down) and store-and-forward queued record count every 1 s.",
      columns: ["t", "link_up", "queued_records"],
      units: ["UTC", "flag", "count"],
      chartKeys: ["link_up", "queued_records"],
      rows: outageRows
    }
  ];

  // Screen-only UTC -> South African Standard Time (UTC+2) formatter
  window.formatSastTime = function (utcIso) {
    return new Date(utcIso).toLocaleTimeString("en-ZA", {
      timeZone: "Africa/Johannesburg",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    });
  };
})();