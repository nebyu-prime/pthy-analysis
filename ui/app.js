const RAW_CSV = "../data/sample_sales.csv";

const fmtCurrency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const fmtNumber = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const fmtFloat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

const lastRunEl = document.getElementById("last-run");
const kpiRevenueEl = document.getElementById("kpi-revenue");
const kpiUnitsEl = document.getElementById("kpi-units");
const kpiRegionEl = document.getElementById("kpi-region");
const kpiProductEl = document.getElementById("kpi-product");
const regionFilterEl = document.getElementById("region-filter");

let rawData = [];
let regionChart = null;

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length === 0) return [];
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(",");
    const row = {};
    headers.forEach((header, i) => {
      const value = values[i] ? values[i].trim() : "";
      const numberValue = Number(value);
      row[header] = Number.isNaN(numberValue) ? value : numberValue;
    });
    return row;
  });
}

function normalizeData(rows) {
  return rows.map((row) => {
    const units = Number(row.units) || 0;
    const price = Number(row.price) || 0;
    const marketing = Number(row.marketing_spend) || 0;
    return {
      ...row,
      units,
      price,
      marketing_spend: marketing,
      revenue: units * price,
    };
  });
}

function summarizeBy(rows, key) {
  const map = new Map();
  rows.forEach((row) => {
    const entry = map.get(row[key]) || {
      [key]: row[key],
      units_total: 0,
      revenue_total: 0,
    };
    entry.units_total += row.units || 0;
    entry.revenue_total += row.revenue || 0;
    map.set(row[key], entry);
  });
  return Array.from(map.values()).sort(
    (a, b) => b.revenue_total - a.revenue_total
  );
}

function mean(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function correlation(valuesA, valuesB) {
  const meanA = mean(valuesA);
  const meanB = mean(valuesB);
  let numerator = 0;
  let denomA = 0;
  let denomB = 0;

  for (let i = 0; i < valuesA.length; i += 1) {
    const diffA = valuesA[i] - meanA;
    const diffB = valuesB[i] - meanB;
    numerator += diffA * diffB;
    denomA += diffA * diffA;
    denomB += diffB * diffB;
  }

  const denominator = Math.sqrt(denomA * denomB);
  if (!denominator) return 0;
  return numerator / denominator;
}

function buildCorrRows(rows) {
  const metrics = ["units", "price", "marketing_spend", "revenue"];
  const columns = metrics.map((metric) =>
    rows.map((row) => row[metric] || 0)
  );
  return metrics.map((metric, i) => {
    const row = { metric };
    metrics.forEach((otherMetric, j) => {
      row[otherMetric] = correlation(columns[i], columns[j]);
    });
    return row;
  });
}

function applyFade(element) {
  if (!element) return;
  element.classList.remove("fade-in");
  void element.offsetWidth;
  element.classList.add("fade-in");
}

function buildTable(container, rows) {
  if (!rows.length) {
    container.innerHTML = "<p>No data available.</p>";
    return;
  }

  const headers = Object.keys(rows[0]);
  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");

  headers.forEach((header) => {
    const th = document.createElement("th");
    th.textContent = header.replace(/_/g, " ");
    headRow.appendChild(th);
  });

  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  rows.forEach((row) => {
    const tr = document.createElement("tr");
    headers.forEach((header) => {
      const td = document.createElement("td");
      const value = row[header];
      if (typeof value === "number" && header.includes("revenue")) {
        td.textContent = fmtCurrency.format(value);
      } else if (typeof value === "number") {
        td.textContent = fmtNumber.format(value);
      } else {
        td.textContent = value;
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.innerHTML = "";
  container.appendChild(table);
  applyFade(container);
}

function buildCorrTable(container, rows) {
  if (!rows.length) {
    container.innerHTML = "<p>No data available.</p>";
    return;
  }

  const headers = Object.keys(rows[0]);
  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");

  headers.forEach((header) => {
    const th = document.createElement("th");
    th.textContent = header === "" ? "metric" : header.replace(/_/g, " ");
    headRow.appendChild(th);
  });

  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  rows.forEach((row) => {
    const tr = document.createElement("tr");
    headers.forEach((header) => {
      const td = document.createElement("td");
      const value = row[header];
      td.textContent = typeof value === "number" ? fmtFloat.format(value) : value;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.innerHTML = "";
  container.appendChild(table);
  applyFade(container);
}

function updateKpis(byRegion, byProduct) {
  const totalRevenue = byRegion.reduce(
    (sum, row) => sum + (row.revenue_total || 0),
    0
  );
  const totalUnits = byRegion.reduce(
    (sum, row) => sum + (row.units_total || 0),
    0
  );

  const topRegion = byRegion[0]?.region || "--";
  const topProduct = byProduct[0]?.product || "--";

  kpiRevenueEl.textContent = fmtCurrency.format(totalRevenue);
  kpiUnitsEl.textContent = fmtNumber.format(totalUnits);
  kpiRegionEl.textContent = topRegion;
  kpiProductEl.textContent = topProduct;
}

function drawChart(byRegion) {
  const ctx = document.getElementById("region-chart");
  if (!ctx) return;

  const labels = byRegion.map((row) => row.region);
  const values = byRegion.map((row) => row.revenue_total);

  if (regionChart) {
    regionChart.data.labels = labels;
    regionChart.data.datasets[0].data = values;
    regionChart.update();
    return;
  }

  regionChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Revenue",
          data: values,
          backgroundColor: "#ff6b4a",
          borderRadius: 8,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => fmtCurrency.format(context.parsed.y),
          },
        },
      },
      scales: {
        y: {
          ticks: {
            callback: (value) => fmtCurrency.format(value),
          },
        },
      },
    },
  });
}

function updateUI(regionValue) {
  const filtered =
    regionValue && regionValue !== "all"
      ? rawData.filter((row) => row.region === regionValue)
      : rawData;

  const byRegion = summarizeBy(filtered, "region");
  const byProduct = summarizeBy(filtered, "product");
  const corrRows = buildCorrRows(filtered);

  buildTable(document.getElementById("region-table"), byRegion);
  buildTable(document.getElementById("product-table"), byProduct);
  buildCorrTable(document.getElementById("corr-table"), corrRows);
  updateKpis(byRegion, byProduct);
  drawChart(byRegion);
}

async function loadData() {
  try {
    const response = await fetch(RAW_CSV);
    if (!response.ok) {
      throw new Error("Failed to load data.");
    }

    const rawText = await response.text();
    rawData = normalizeData(parseCsv(rawText));

    const regions = Array.from(new Set(rawData.map((row) => row.region))).sort();
    regions.forEach((region) => {
      const option = document.createElement("option");
      option.value = region;
      option.textContent = region;
      regionFilterEl.appendChild(option);
    });

    regionFilterEl.addEventListener("change", (event) => {
      updateUI(event.target.value);
    });

    updateUI("all");

    lastRunEl.textContent = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  } catch (error) {
    lastRunEl.textContent = "Check data path";
    document.getElementById("region-table").innerHTML =
      "<p>Unable to load data. Run the analysis first.</p>";
    document.getElementById("product-table").innerHTML =
      "<p>Unable to load data. Run the analysis first.</p>";
    document.getElementById("corr-table").innerHTML =
      "<p>Unable to load data. Run the analysis first.</p>";
  }
}

loadData();
