const fs = require("fs-extra");
const path = require("path");

function makeMarkdownTable(rows) {
  if (!rows || rows.length === 0) {
    return "_Нет данных._";
  }

  const columns = Object.keys(rows[0]);

  const header = `| ${columns.join(" | ")} |`;

  const separator = `| ${columns.map(() => "---").join(" | ")} |`;

  const body = rows
    .map((row) => {
      return `| ${columns
        .map((col) => {
          const value = row[col];

          if (value === null || value === undefined) {
            return "";
          }

          return String(value).replace(/\|/g, "/");
        })
        .join(" | ")} |`;
    })
    .join("\n");

  return `${header}\n${separator}\n${body}`;
}

async function generateReport(results) {
  const report = `
# Анализ больших данных ресторана

## Описательная статистика

${makeMarkdownTable(results.descriptiveStatistics)}

---

## Анализ пропусков

${makeMarkdownTable(results.missingValues)}

---

## Анализ выбросов

${makeMarkdownTable(results.outlierAnalysis)}

---

## KPI ресторана

${makeMarkdownTable([results.generalKpi])}

---

## Выручка по дням

${makeMarkdownTable(results.dailyRevenue.slice(0, 30))}

---

## Топ блюд

${makeMarkdownTable(results.topDishes.slice(0, 20))}

---

## Эффективность официантов

${makeMarkdownTable(results.waiterPerformance.slice(0, 20))}

---

## Выручка по дням недели

${makeMarkdownTable(results.revenueByWeekday)}

---

## Способы оплаты

${makeMarkdownTable(results.paymentMethods)}

---

## Основные выводы

1. Проведен полный цикл EDA анализа.
2. Рассчитаны основные статистики.
3. Выявлены выбросы методом IQR.
4. Выполнен анализ пропусков.
5. Построены графики по ключевым метрикам.
6. Определены наиболее прибыльные блюда.
7. Выполнен анализ выручки ресторана.
`;

  await fs.writeFile(
    path.join(__dirname, "..", "output", "analytical_report.md"),
    report.trim(),
    "utf8"
  );
}

module.exports = {
  generateReport,
};