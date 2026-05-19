const fs = require("fs-extra");
const path = require("path");
const dayjs = require("dayjs");
const { Parser } = require("json2csv");
const { OUTPUT_DIR, CSV_DIR } = require("./config");

function toNumber(value) {
  if (value === null || value === undefined || value === "") return 0;

  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}

function round(value, digits = 2) {
  return Number(toNumber(value).toFixed(digits));
}

function getDate(value) {
  if (!value) return "Не указано";

  const date = dayjs(value);

  return date.isValid() ? date.format("YYYY-MM-DD") : "Не указано";
}

function getMonth(value) {
  if (!value) return "Не указано";

  const date = dayjs(value);

  return date.isValid() ? date.format("YYYY-MM") : "Не указано";
}

function getWeekday(value) {
  if (!value) return "Не указано";

  const date = dayjs(value);

  if (!date.isValid()) return "Не указано";

  const map = {
    0: "Воскресенье",
    1: "Понедельник",
    2: "Вторник",
    3: "Среда",
    4: "Четверг",
    5: "Пятница",
    6: "Суббота",
  };

  return map[date.day()];
}

function getWeekdayNumber(value) {
  if (!value) return 0;

  const date = dayjs(value);

  if (!date.isValid()) return 0;

  const day = date.day();

  return day === 0 ? 7 : day;
}

function groupBy(array, keyGetter) {
  const map = new Map();

  for (const item of array || []) {
    const key = keyGetter(item) ?? "Не указано";

    if (!map.has(key)) {
      map.set(key, []);
    }

    map.get(key).push(item);
  }

  return map;
}

function sum(array, getter) {
  return (array || []).reduce((total, item) => total + toNumber(getter(item)), 0);
}

function avg(array, getter) {
  if (!array || array.length === 0) return 0;

  return sum(array, getter) / array.length;
}

function min(array, getter) {
  if (!array || array.length === 0) return 0;

  return Math.min(...array.map((item) => toNumber(getter(item))));
}

function max(array, getter) {
  if (!array || array.length === 0) return 0;

  return Math.max(...array.map((item) => toNumber(getter(item))));
}

function percent(part, total) {
  if (toNumber(total) === 0) return 0;

  return round((toNumber(part) * 100) / toNumber(total));
}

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

          if (value === null || value === undefined) return "";

          return String(value).replace(/\|/g, "/").replace(/\n/g, " ");
        })
        .join(" | ")} |`;
    })
    .join("\n");

  return `${header}\n${separator}\n${body}`;
}

function findTopBy(data, field) {
  if (!data || data.length === 0) return null;

  return data.reduce((best, current) => {
    return toNumber(current[field]) > toNumber(best[field]) ? current : best;
  }, data[0]);
}

async function saveJson(filename, data) {
  await fs.ensureDir(OUTPUT_DIR);
  await fs.writeJson(path.join(OUTPUT_DIR, filename), data, { spaces: 2 });
}

async function saveCsv(filename, data) {
  await fs.ensureDir(CSV_DIR);

  if (!data || data.length === 0) {
    await fs.writeFile(path.join(CSV_DIR, filename), "", "utf8");
    return;
  }

  const parser = new Parser({
    fields: Object.keys(data[0]),
  });

  const csv = parser.parse(data);

  await fs.writeFile(path.join(CSV_DIR, filename), csv, "utf8");
}

module.exports = {
  toNumber,
  round,
  getDate,
  getMonth,
  getWeekday,
  getWeekdayNumber,
  groupBy,
  sum,
  avg,
  min,
  max,
  percent,
  makeMarkdownTable,
  findTopBy,
  saveJson,
  saveCsv,
};