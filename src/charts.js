const fs = require("fs-extra");
const path = require("path");
const { CHARTS_DIR } = require("./config");

function n(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function safe(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function saveSvg(filename, svg) {
  await fs.ensureDir(CHARTS_DIR);
  await fs.writeFile(path.join(CHARTS_DIR, filename), svg, "utf8");
}

function barChart(title, rows, labelKey, valueKey, filename, limit = 12) {
  const data = rows.slice(0, limit);
  const width = 1400;
  const height = Math.max(700, 120 + data.length * 58);
  const left = 360;
  const top = 90;
  const right = 80;
  const max = Math.max(...data.map((x) => n(x[valueKey])), 1);
  const chartWidth = width - left - right;

  const bars = data.map((item, i) => {
    const value = n(item[valueKey]);
    const y = top + i * 55;
    const w = (value / max) * chartWidth;
    return `
      <text x="30" y="${y + 28}" font-size="17" fill="#111827">${safe(item[labelKey]).slice(0, 38)}</text>
      <rect x="${left}" y="${y}" width="${w}" height="36" rx="8" fill="#4f46e5"></rect>
      <text x="${Math.min(left + w + 12, width - 220)}" y="${y + 25}" font-size="16" fill="#111827">${value.toLocaleString("ru-RU")}</text>
    `;
  }).join("");

  return saveSvg(filename, `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect width="100%" height="100%" fill="white"/>
      <text x="40" y="50" font-size="30" font-weight="bold" fill="#111827">${safe(title)}</text>
      ${bars}
    </svg>
  `);
}

function lineChart(title, rows, labelKey, valueKey, filename) {
  const data = rows.filter((x) => x[labelKey] && x[labelKey] !== "Не указано");
  const width = 1400;
  const height = 800;
  const left = 90;
  const right = 60;
  const top = 90;
  const bottom = 120;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const max = Math.max(...data.map((x) => n(x[valueKey])), 1);

  const points = data.map((item, i) => {
    const x = left + (i / Math.max(data.length - 1, 1)) * chartWidth;
    const y = height - bottom - (n(item[valueKey]) / max) * chartHeight;
    return { x, y, label: item[labelKey], value: n(item[valueKey]) };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");

  const circles = points.map((p) => `
    <circle cx="${p.x}" cy="${p.y}" r="5" fill="#4f46e5">
      <title>${safe(p.label)}: ${p.value.toLocaleString("ru-RU")}</title>
    </circle>
  `).join("");

  return saveSvg(filename, `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect width="100%" height="100%" fill="white"/>
      <text x="40" y="50" font-size="30" font-weight="bold" fill="#111827">${safe(title)}</text>
      <line x1="${left}" y1="${height - bottom}" x2="${width - right}" y2="${height - bottom}" stroke="#d1d5db"/>
      <line x1="${left}" y1="${top}" x2="${left}" y2="${height - bottom}" stroke="#d1d5db"/>
      <polyline points="${polyline}" fill="none" stroke="#4f46e5" stroke-width="4"/>
      ${circles}
    </svg>
  `);
}

function histogram(title, rows, valueKey, filename) {
  const values = rows.map((x) => n(x[valueKey])).filter((x) => x > 0);
  const bins = 10;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = (max - min) / bins || 1;

  const grouped = Array.from({ length: bins }, (_, i) => ({
    Интервал: `${Math.round(min + i * step).toLocaleString("ru-RU")}–${Math.round(min + (i + 1) * step).toLocaleString("ru-RU")}`,
    Количество: 0,
  }));

  values.forEach((v) => {
    const index = Math.min(Math.floor((v - min) / step), bins - 1);
    grouped[index].Количество += 1;
  });

  return barChart(title, grouped, "Интервал", "Количество", filename, bins);
}

async function generateCharts(results) {
  await lineChart("Динамика выручки по дням", results.dailyRevenue, "Дата", "Выручка", "01_daily_revenue.svg");
  await barChart("Топ блюд по выручке", results.topDishes, "Блюдо", "Выручка", "02_top_dishes_revenue.svg", 15);
  await barChart("Топ блюд по количеству продаж", results.topDishes, "Блюдо", "Количество_продаж", "03_top_dishes_quantity.svg", 15);
  await barChart("Эффективность официантов по выручке", results.waiterPerformance, "Официант", "Выручка", "04_waiters_revenue.svg", 15);
  await barChart("Выручка по дням недели", results.revenueByWeekday, "День_недели", "Выручка", "05_weekday_revenue.svg", 7);
  await barChart("Способы оплаты по выручке", results.paymentMethods, "Способ_оплаты", "Выручка", "06_payment_methods.svg", 10);
  await barChart("Описательная статистика: среднее значение", results.descriptiveStatistics, "Признак", "mean", "07_descriptive_mean.svg", 10);
  await barChart("Анализ пропусков", results.missingValues, "Признак", "Пропусков", "08_missing_values.svg", 12);
  await barChart("Выбросы по правилу IQR", results.outlierAnalysis, "Признак", "Выбросов", "09_outliers_iqr.svg", 10);

  const billRows = results.logTransformAnalysis || [];
  if (billRows.length) {
    await histogram("Распределение итоговой суммы счёта", billRows, "Итоговая_сумма", "10_histogram_bill_amount.svg");
    await histogram("Распределение после лог-преобразования ln(x+1)", billRows, "Лог_итоговой_суммы", "11_histogram_log_bill_amount.svg");
  }
}

module.exports = {
  generateCharts,
};