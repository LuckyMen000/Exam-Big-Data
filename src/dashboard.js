const fs = require("fs-extra");
const path = require("path");
const { OUTPUT_DIR } = require("./config");

function safe(value) {
  return String(value ?? "")
    .replace(/`/g, "")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function toJson(data) {
  return JSON.stringify(data || []);
}

async function generateDashboard(results) {
  const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <title>BI Dashboard — Restaurant Big Data Analysis</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />

  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>

  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      font-family: Arial, sans-serif;
      background: #f3f4f6;
      color: #111827;
    }

    header {
      background: #111827;
      color: white;
      padding: 28px 40px;
    }

    header h1 {
      margin: 0;
      font-size: 32px;
    }

    header p {
      margin: 8px 0 0;
      color: #d1d5db;
    }

    main {
      padding: 30px 40px;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 18px;
      margin-bottom: 28px;
    }

    .card {
      background: white;
      border-radius: 18px;
      padding: 22px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.06);
    }

    .kpi-title {
      font-size: 14px;
      color: #6b7280;
      margin-bottom: 8px;
    }

    .kpi-value {
      font-size: 28px;
      font-weight: 700;
      color: #111827;
    }

    .section-title {
      font-size: 24px;
      margin: 34px 0 18px;
    }

    .charts-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 22px;
    }

    canvas {
      width: 100% !important;
      height: 360px !important;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
    }

    th, td {
      padding: 12px 10px;
      border-bottom: 1px solid #e5e7eb;
      text-align: left;
    }

    th {
      background: #f9fafb;
      color: #374151;
    }

    .table-wrapper {
      overflow-x: auto;
    }

    .note {
      background: #eef2ff;
      border-left: 5px solid #4f46e5;
      padding: 18px;
      border-radius: 12px;
      line-height: 1.6;
    }

    @media (max-width: 1100px) {
      .kpi-grid {
        grid-template-columns: repeat(2, 1fr);
      }

      .charts-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 650px) {
      main {
        padding: 20px;
      }

      .kpi-grid {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>

<body>
  <header>
    <h1>BI Dashboard ресторана</h1>
    <p>Автоматический анализ продаж, выручки, блюд, официантов, оплат, пропусков и выбросов</p>
  </header>

  <main>
    <section class="kpi-grid">
      <div class="card">
        <div class="kpi-title">Общая выручка</div>
        <div class="kpi-value">${Number(results.generalKpi?.Общая_выручка || 0).toLocaleString("ru-RU")}</div>
      </div>

      <div class="card">
        <div class="kpi-title">Средний чек</div>
        <div class="kpi-value">${Number(results.generalKpi?.Средний_чек || 0).toLocaleString("ru-RU")}</div>
      </div>

      <div class="card">
        <div class="kpi-title">Оплаченных счетов</div>
        <div class="kpi-value">${Number(results.generalKpi?.Количество_оплаченных_счетов || 0).toLocaleString("ru-RU")}</div>
      </div>

      <div class="card">
        <div class="kpi-title">Максимальный чек</div>
        <div class="kpi-value">${Number(results.generalKpi?.Максимальный_чек || 0).toLocaleString("ru-RU")}</div>
      </div>
    </section>

    <div class="note">
      <b>Что показывает dashboard:</b> здесь собраны ключевые бизнес-показатели ресторана: динамика выручки, топ блюд,
      эффективность официантов, способы оплаты, анализ пропусков и выбросов. Это визуальное представление результатов,
      которые были рассчитаны в проекте Big Data Analysis.
    </div>

    <h2 class="section-title">Финансовая аналитика</h2>

    <section class="charts-grid">
      <div class="card">
        <canvas id="dailyRevenueChart"></canvas>
      </div>

      <div class="card">
        <canvas id="weekdayRevenueChart"></canvas>
      </div>

      <div class="card">
        <canvas id="paymentMethodsChart"></canvas>
      </div>

      <div class="card">
        <canvas id="topDishesRevenueChart"></canvas>
      </div>
    </section>

    <h2 class="section-title">Операционная аналитика</h2>

    <section class="charts-grid">
      <div class="card">
        <canvas id="topDishesQuantityChart"></canvas>
      </div>

      <div class="card">
        <canvas id="waitersChart"></canvas>
      </div>

      <div class="card">
        <canvas id="missingChart"></canvas>
      </div>

      <div class="card">
        <canvas id="outliersChart"></canvas>
      </div>
    </section>

    <h2 class="section-title">Топ блюд по выручке</h2>

    <div class="card table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Блюдо</th>
            <th>Тип</th>
            <th>Продажи</th>
            <th>Выручка</th>
            <th>Прибыль</th>
            <th>Маржинальность</th>
          </tr>
        </thead>
        <tbody>
          ${(results.topDishes || []).slice(0, 15).map((dish) => `
            <tr>
              <td>${safe(dish.Блюдо)}</td>
              <td>${safe(dish.Тип_блюда)}</td>
              <td>${Number(dish.Количество_продаж || 0).toLocaleString("ru-RU")}</td>
              <td>${Number(dish.Выручка || 0).toLocaleString("ru-RU")}</td>
              <td>${Number(dish.Прибыль || 0).toLocaleString("ru-RU")}</td>
              <td>${Number(dish.Маржинальность_процент || 0).toLocaleString("ru-RU")}%</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  </main>

  <script>
    const dailyRevenue = ${toJson(results.dailyRevenue)};
    const revenueByWeekday = ${toJson(results.revenueByWeekday)};
    const paymentMethods = ${toJson(results.paymentMethods)};
    const topDishes = ${toJson((results.topDishes || []).slice(0, 10))};
    const waiterPerformance = ${toJson((results.waiterPerformance || []).slice(0, 10))};
    const missingValues = ${toJson(results.missingValues)};
    const outlierAnalysis = ${toJson(results.outlierAnalysis)};

    function formatNumber(value) {
      return Number(value || 0).toLocaleString("ru-RU");
    }

    function makeLineChart(id, title, labels, data, label) {
      new Chart(document.getElementById(id), {
        type: "line",
        data: {
          labels,
          datasets: [{
            label,
            data,
            borderWidth: 3,
            tension: 0.35,
            fill: false
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: {
              display: true,
              text: title,
              font: { size: 18 }
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return label + ": " + formatNumber(context.raw);
                }
              }
            }
          }
        }
      });
    }

    function makeBarChart(id, title, labels, data, label) {
      new Chart(document.getElementById(id), {
        type: "bar",
        data: {
          labels,
          datasets: [{
            label,
            data,
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: {
              display: true,
              text: title,
              font: { size: 18 }
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return label + ": " + formatNumber(context.raw);
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true
            }
          }
        }
      });
    }

    function makePieChart(id, title, labels, data) {
      new Chart(document.getElementById(id), {
        type: "pie",
        data: {
          labels,
          datasets: [{
            data
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: {
              display: true,
              text: title,
              font: { size: 18 }
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return context.label + ": " + formatNumber(context.raw);
                }
              }
            }
          }
        }
      });
    }

    makeLineChart(
      "dailyRevenueChart",
      "Динамика выручки по дням",
      dailyRevenue.map(x => x.Дата),
      dailyRevenue.map(x => x.Выручка),
      "Выручка"
    );

    makeBarChart(
      "weekdayRevenueChart",
      "Выручка по дням недели",
      revenueByWeekday.map(x => x.День_недели),
      revenueByWeekday.map(x => x.Выручка),
      "Выручка"
    );

    makePieChart(
      "paymentMethodsChart",
      "Структура способов оплаты",
      paymentMethods.map(x => x.Способ_оплаты),
      paymentMethods.map(x => x.Выручка)
    );

    makeBarChart(
      "topDishesRevenueChart",
      "Топ блюд по выручке",
      topDishes.map(x => x.Блюдо),
      topDishes.map(x => x.Выручка),
      "Выручка"
    );

    makeBarChart(
      "topDishesQuantityChart",
      "Топ блюд по количеству продаж",
      topDishes.map(x => x.Блюдо),
      topDishes.map(x => x.Количество_продаж),
      "Количество продаж"
    );

    makeBarChart(
      "waitersChart",
      "Официанты по выручке",
      waiterPerformance.map(x => x.Официант),
      waiterPerformance.map(x => x.Общая_выручка || x.Выручка),
      "Выручка"
    );

    makeBarChart(
      "missingChart",
      "Анализ пропусков",
      missingValues.map(x => x.Признак),
      missingValues.map(x => x.Пропусков),
      "Пропусков"
    );

    makeBarChart(
      "outliersChart",
      "Выбросы по правилу IQR",
      outlierAnalysis.map(x => x.Признак),
      outlierAnalysis.map(x => x.Выбросов),
      "Выбросов"
    );
  </script>
</body>
</html>
`;

  await fs.ensureDir(OUTPUT_DIR);
  await fs.writeFile(path.join(OUTPUT_DIR, "dashboard.html"), html.trim(), "utf8");
}

module.exports = {
  generateDashboard,
};