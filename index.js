const { buildAnalysis } = require("./src/analysis");
const { generateCharts } = require("./src/charts");
const { generateReport } = require("./src/report");
const { generateDashboard } = require("./src/dashboard");
const { saveJson, saveCsv } = require("./src/utils");

async function main() {
  console.log("Запуск анализа...");

  const results = await buildAnalysis();

  console.log("Сохранение JSON...");
  await saveJson("full_analysis.json", results);

  console.log("Сохранение CSV...");
  await saveCsv("01_general_kpi.csv", [results.generalKpi]);
  await saveCsv("02_daily_revenue.csv", results.dailyRevenue);
  await saveCsv("03_top_dishes.csv", results.topDishes);
  await saveCsv("04_waiter_performance.csv", results.waiterPerformance);
  await saveCsv("05_revenue_by_weekday.csv", results.revenueByWeekday);
  await saveCsv("06_payment_methods.csv", results.paymentMethods);
  await saveCsv("07_descriptive_statistics.csv", results.descriptiveStatistics);
  await saveCsv("08_missing_values.csv", results.missingValues);
  await saveCsv("09_outlier_analysis.csv", results.outlierAnalysis);

  if (results.dataQuality) {
    await saveCsv("10_data_quality.csv", results.dataQuality);
  }

  if (results.revenueByDishType) {
    await saveCsv("11_revenue_by_dish_type.csv", results.revenueByDishType);
  }

  if (results.clientSegments) {
    await saveCsv("12_client_segments.csv", results.clientSegments);
  }

  if (results.hallTableAnalysis) {
    await saveCsv("13_hall_table_analysis.csv", results.hallTableAnalysis);
  }

  if (results.logTransformAnalysis) {
    await saveCsv("14_log_transform_analysis.csv", results.logTransformAnalysis);
  }

  console.log("Построение графиков...");
  await generateCharts(results);

  console.log("Создание отчёта...");
  await generateReport(results);

  console.log("Создание BI Dashboard...");
  await generateDashboard(results);

  console.log("");
  console.log("Готово. Файлы сохранены в папку output/");
  console.log("BI Dashboard: output/dashboard.html");
}

main().catch((error) => {
  console.error("");
  console.error("Ошибка:");
  console.error(error.message);
  process.exit(1);
});