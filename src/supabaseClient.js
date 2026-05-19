const { createClient } = require("@supabase/supabase-js");
const { SUPABASE_URL, SUPABASE_KEY } = require("./config");

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function getCount(tableName) {
  const { count, error } = await supabase
    .from(tableName)
    .select("*", { count: "exact", head: true });

  if (error) {
    throw new Error(`Ошибка подсчёта таблицы "${tableName}": ${error.message}`);
  }

  return count || 0;
}

async function fetchAll(tableName, orderColumn = null) {
  const pageSize = 1000;
  let from = 0;
  const allRows = [];

  while (true) {
    let query = supabase.from(tableName).select("*");

    if (orderColumn) {
      query = query.order(orderColumn, { ascending: true });
    }

    const { data, error } = await query.range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`Ошибка загрузки таблицы "${tableName}": ${error.message}`);
    }

    if (!data || data.length === 0) break;

    allRows.push(...data);

    if (data.length < pageSize) break;

    from += pageSize;
  }

  return allRows;
}

module.exports = {
  supabase,
  getCount,
  fetchAll,
};