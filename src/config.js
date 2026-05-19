require("dotenv").config();

const path = require("path");

const ROOT_DIR = path.join(__dirname, "..");
const OUTPUT_DIR = path.join(ROOT_DIR, "output");
const CSV_DIR = path.join(OUTPUT_DIR, "csv");
const CHARTS_DIR = path.join(OUTPUT_DIR, "charts");

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.REACT_APP_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL;

const SUPABASE_KEY =
  process.env.SUPABASE_KEY ||
  process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error("Не найдены SUPABASE_URL / SUPABASE_KEY в .env");
}

const TABLES = [
  "Клиенты",
  "Залы",
  "Столы",
  "Должности",
  "Официанты",
  "Смены",
  "Закрепления_столов",
  "Типы_блюд",
  "Блюда_меню",
  "Бронирования",
  "Заказы",
  "Позиции_заказов",
  "Счета",
  "Оплаты",
  "Бонусы_официантов",
  "Финансовые_итоги_дня",
];

module.exports = {
  ROOT_DIR,
  OUTPUT_DIR,
  CSV_DIR,
  CHARTS_DIR,
  SUPABASE_URL,
  SUPABASE_KEY,
  TABLES,
};