const { fetchAll } = require("./supabaseClient");

const {
  descriptiveStats,
  missingAnalysis,
  iqrOutliers,
} = require("./statistics");

function toNumber(value) {
  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}

function round(value, digits = 2) {
  return Number(Number(value || 0).toFixed(digits));
}

function getDate(value) {
  if (!value) {
    return "Не указано";
  }

  return String(value).split("T")[0];
}

function getWeekday(value) {
  if (!value) {
    return "Не указано";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Не указано";
  }

  const days = [
    "Воскресенье",
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
  ];

  return days[date.getDay()];
}

function getWeekdayOrder(day) {
  const order = {
    Понедельник: 1,
    Вторник: 2,
    Среда: 3,
    Четверг: 4,
    Пятница: 5,
    Суббота: 6,
    Воскресенье: 7,
  };

  return order[day] || 99;
}

function groupBy(array, keyGetter) {
  const map = new Map();

  for (const item of array || []) {
    const key = keyGetter(item) || "Не указано";

    if (!map.has(key)) {
      map.set(key, []);
    }

    map.get(key).push(item);
  }

  return map;
}

function sum(array, getter) {
  return (array || []).reduce((total, item) => {
    return total + toNumber(getter(item));
  }, 0);
}

function avg(array, getter) {
  if (!array || array.length === 0) {
    return 0;
  }

  return sum(array, getter) / array.length;
}

function max(array, getter) {
  if (!array || array.length === 0) {
    return 0;
  }

  return Math.max(...array.map((item) => toNumber(getter(item))));
}

function min(array, getter) {
  if (!array || array.length === 0) {
    return 0;
  }

  return Math.min(...array.map((item) => toNumber(getter(item))));
}

function percent(part, total) {
  if (!total) {
    return 0;
  }

  return round((toNumber(part) * 100) / toNumber(total));
}

async function buildAnalysis() {
  console.log("Загрузка данных из Supabase...");

  const clients = await fetchAll("Клиенты", "ID_клиента");
  const halls = await fetchAll("Залы", "ID_зала");
  const restaurantTables = await fetchAll("Столы", "ID_стола");
  const waiters = await fetchAll("Официанты", "ID_официанта");
  const orders = await fetchAll("Заказы", "ID_заказа");
  const orderItems = await fetchAll("Позиции_заказов", "ID_позиции");
  const bills = await fetchAll("Счета", "ID_счета");
  const payments = await fetchAll("Оплаты", "ID_оплаты");

  console.log("Данные загружены.");

  const paidBills = bills.filter((bill) => {
    return bill["Статус_счета"] === "Оплачен";
  });

  const paidOrderIds = new Set(
    paidBills.map((bill) => bill["ID_заказа"])
  );

  const paidOrderItems = orderItems.filter((item) => {
    return paidOrderIds.has(item["ID_заказа"]);
  });

  const waiterMap = new Map(
    waiters.map((waiter) => [
      waiter["ID_официанта"],
      waiter,
    ])
  );

  const orderMap = new Map(
    orders.map((order) => [
      order["ID_заказа"],
      order,
    ])
  );

  const tableMap = new Map(
    restaurantTables.map((table) => [
      table["ID_стола"],
      table,
    ])
  );

  const hallMap = new Map(
    halls.map((hall) => [
      hall["ID_зала"],
      hall,
    ])
  );

  const totalRevenue = sum(
    paidBills,
    (bill) => bill["Итоговая_сумма"]
  );

  const totalDiscount = sum(
    paidBills,
    (bill) => bill["Сумма_скидки"]
  );

  const totalServiceFee = sum(
    paidBills,
    (bill) => bill["Сервисный_сбор"]
  );

  const generalKpi = {
    Количество_клиентов: clients.length,
    Количество_заказов: orders.length,
    Количество_позиций_заказов: orderItems.length,
    Количество_счетов: bills.length,
    Количество_оплаченных_счетов: paidBills.length,
    Количество_оплат: payments.length,
    Общая_выручка: round(totalRevenue),
    Средний_чек: round(avg(paidBills, (bill) => bill["Итоговая_сумма"])),
    Минимальный_чек: round(min(paidBills, (bill) => bill["Итоговая_сумма"])),
    Максимальный_чек: round(max(paidBills, (bill) => bill["Итоговая_сумма"])),
    Общая_сумма_скидок: round(totalDiscount),
    Общий_сервисный_сбор: round(totalServiceFee),
  };

  const dataQuality = [
    {
      Проверка: "Счета без даты оплаты",
      Количество: paidBills.filter((bill) => !bill["Дата_оплаты"]).length,
    },
    {
      Проверка: "Счета с нулевой или отрицательной суммой",
      Количество: bills.filter((bill) => {
        return toNumber(bill["Итоговая_сумма"]) <= 0;
      }).length,
    },
    {
      Проверка: "Заказы без официанта",
      Количество: orders.filter((order) => !order["ID_официанта"]).length,
    },
    {
      Проверка: "Позиции заказов без блюда",
      Количество: orderItems.filter((item) => !item["ID_блюда"]).length,
    },
    {
      Проверка: "Оплаты с возвратами",
      Количество: payments.filter((payment) => {
        return payment["Возврат_оформлен"] === true;
      }).length,
    },
    {
      Проверка: "Счета без клиента",
      Количество: bills.filter((bill) => !bill["ID_клиента"]).length,
    },
    {
      Проверка: "Счета без официанта",
      Количество: bills.filter((bill) => !bill["ID_официанта"]).length,
    },
  ];

  const dailyRevenue = Array.from(
    groupBy(paidBills, (bill) => getDate(bill["Дата_оплаты"]))
  )
    .map(([date, items]) => ({
      Дата: date,
      Количество_счетов: items.length,
      Выручка: round(sum(items, (bill) => bill["Итоговая_сумма"])),
      Средний_чек: round(avg(items, (bill) => bill["Итоговая_сумма"])),
      Скидки: round(sum(items, (bill) => bill["Сумма_скидки"])),
      Сервисный_сбор: round(sum(items, (bill) => bill["Сервисный_сбор"])),
    }))
    .sort((a, b) => String(a.Дата).localeCompare(String(b.Дата)));

  const revenueByDishType = Array.from(
    groupBy(
      paidOrderItems,
      (item) => item["Тип_блюда_на_момент_заказа"] || "Без типа"
    )
  )
    .map(([type, items]) => {
      const revenue = sum(items, (item) => item["Сумма_позиции"]);
      const profit = sum(items, (item) => item["Прибыль_позиции"]);

      return {
        Тип_блюда: type,
        Количество_проданных_блюд: sum(items, (item) => item["Количество"]),
        Выручка: round(revenue),
        Себестоимость: round(sum(items, (item) => item["Себестоимость_позиции"])),
        Валовая_прибыль: round(profit),
        Маржинальность_процент: percent(profit, revenue),
        Средняя_цена: round(avg(items, (item) => item["Цена_за_единицу"])),
      };
    })
    .sort((a, b) => b.Выручка - a.Выручка);

  const topDishes = Array.from(
    groupBy(
      paidOrderItems,
      (item) => item["Название_блюда_на_момент_заказа"] || "Без названия"
    )
  )
    .map(([dish, items]) => {
      const revenue = sum(items, (item) => item["Сумма_позиции"]);
      const profit = sum(items, (item) => item["Прибыль_позиции"]);

      return {
        Блюдо: dish,
        Тип_блюда: items[0]?.["Тип_блюда_на_момент_заказа"] || "Без типа",
        Количество_продаж: sum(items, (item) => item["Количество"]),
        Выручка: round(revenue),
        Себестоимость: round(sum(items, (item) => item["Себестоимость_позиции"])),
        Прибыль: round(profit),
        Маржинальность_процент: percent(profit, revenue),
        Средняя_цена: round(avg(items, (item) => item["Цена_за_единицу"])),
      };
    })
    .sort((a, b) => b.Выручка - a.Выручка)
    .slice(0, 50);

  const waiterPerformance = Array.from(
    groupBy(paidBills, (bill) => bill["ID_официанта"])
  )
    .map(([waiterId, items]) => {
      const waiter = waiterMap.get(Number(waiterId)) || {};
      const revenue = sum(items, (bill) => bill["Итоговая_сумма"]);
      const bonusPercent = toNumber(waiter["Процент_бонуса"]);

      return {
        Официант: waiter["ФИО"] || `Официант ID ${waiterId}`,
        Количество_счетов: items.length,
        Количество_заказов: new Set(items.map((bill) => bill["ID_заказа"])).size,
        Общая_выручка: round(revenue),
        Выручка: round(revenue),
        Доля_выручки_процент: percent(revenue, totalRevenue),
        Средний_чек: round(avg(items, (bill) => bill["Итоговая_сумма"])),
        Максимальный_чек: round(max(items, (bill) => bill["Итоговая_сумма"])),
        Процент_бонуса: bonusPercent,
        Расчетный_бонус: round((revenue * bonusPercent) / 100),
        Средний_рейтинг: toNumber(waiter["Средний_рейтинг"]),
        Количество_жалоб: toNumber(waiter["Количество_жалоб"]),
      };
    })
    .sort((a, b) => b.Общая_выручка - a.Общая_выручка);

  const revenueByWeekday = Array.from(
    groupBy(paidBills, (bill) => getWeekday(bill["Дата_оплаты"]))
  )
    .map(([weekday, items]) => ({
      День_недели: weekday,
      Номер_дня_недели: getWeekdayOrder(weekday),
      Количество_счетов: items.length,
      Выручка: round(sum(items, (bill) => bill["Итоговая_сумма"])),
      Средний_чек: round(avg(items, (bill) => bill["Итоговая_сумма"])),
    }))
    .sort((a, b) => a.Номер_дня_недели - b.Номер_дня_недели);

  const paymentMethods = Array.from(
    groupBy(paidBills, (bill) => bill["Способ_оплаты"] || "Не указан")
  )
    .map(([method, items]) => {
      const revenue = sum(items, (bill) => bill["Итоговая_сумма"]);

      return {
        Способ_оплаты: method,
        Количество_оплат: items.length,
        Количество: items.length,
        Выручка: round(revenue),
        Средний_чек: round(avg(items, (bill) => bill["Итоговая_сумма"])),
        Доля_выручки_процент: percent(revenue, totalRevenue),
      };
    })
    .sort((a, b) => b.Выручка - a.Выручка);

  const clientSegments = Array.from(
    groupBy(clients, (client) => client["Тип_клиента"] || "Не указан")
  )
    .map(([segment, items]) => ({
      Тип_клиента: segment,
      Количество_клиентов: items.length,
      Среднее_количество_посещений: round(
        avg(items, (client) => client["Количество_посещений"])
      ),
      Общая_сумма_покупок: round(
        sum(items, (client) => client["Общая_сумма_покупок"])
      ),
      Средняя_сумма_покупок: round(
        avg(items, (client) => client["Общая_сумма_покупок"])
      ),
    }))
    .sort((a, b) => b.Общая_сумма_покупок - a.Общая_сумма_покупок);

  const hallStatsMap = new Map();

  for (const hall of halls) {
    hallStatsMap.set(hall["ID_зала"], {
      Зал: hall["Название_зала"] || `Зал ID ${hall["ID_зала"]}`,
      Количество_столов: 0,
      Количество_заказов: 0,
      Выручка: 0,
      bills: [],
    });
  }

  for (const table of restaurantTables) {
    const hallId = table["ID_зала"];

    if (hallStatsMap.has(hallId)) {
      hallStatsMap.get(hallId).Количество_столов += 1;
    }
  }

  for (const bill of paidBills) {
    const order = orderMap.get(bill["ID_заказа"]);

    if (!order) {
      continue;
    }

    const table = tableMap.get(order["ID_стола"]);

    if (!table) {
      continue;
    }

    const hall = hallMap.get(table["ID_зала"]);
    const hallStat = hallStatsMap.get(table["ID_зала"]);

    if (!hall || !hallStat) {
      continue;
    }

    hallStat.Количество_заказов += 1;
    hallStat.Выручка += toNumber(bill["Итоговая_сумма"]);
    hallStat.bills.push(bill);
  }

  const hallTableAnalysis = Array.from(hallStatsMap.values())
    .map((hall) => ({
      Зал: hall.Зал,
      Количество_столов: hall.Количество_столов,
      Количество_заказов: hall.Количество_заказов,
      Выручка: round(hall.Выручка),
      Средний_чек: round(avg(hall.bills, (bill) => bill["Итоговая_сумма"])),
    }))
    .sort((a, b) => b.Выручка - a.Выручка);

  const billNumericDataset = paidBills.map((bill) => ({
    Итоговая_сумма: toNumber(bill["Итоговая_сумма"]),
    Сумма_скидки: toNumber(bill["Сумма_скидки"]),
    Сервисный_сбор: toNumber(bill["Сервисный_сбор"]),
  }));

  const orderItemNumericDataset = paidOrderItems.map((item) => ({
    Сумма_позиции: toNumber(item["Сумма_позиции"]),
    Цена_за_единицу: toNumber(item["Цена_за_единицу"]),
    Количество: toNumber(item["Количество"]),
    Себестоимость_позиции: toNumber(item["Себестоимость_позиции"]),
    Прибыль_позиции: toNumber(item["Прибыль_позиции"]),
  }));

  const descriptiveStatistics = [
    ...descriptiveStats(billNumericDataset, [
      "Итоговая_сумма",
      "Сумма_скидки",
      "Сервисный_сбор",
    ]),
    ...descriptiveStats(orderItemNumericDataset, [
      "Сумма_позиции",
      "Цена_за_единицу",
      "Количество",
      "Себестоимость_позиции",
      "Прибыль_позиции",
    ]),
  ];

  const missingValues = [
    ...missingAnalysis(bills, [
      "ID_счета",
      "ID_заказа",
      "ID_клиента",
      "ID_официанта",
      "Итоговая_сумма",
      "Сумма_скидки",
      "Сервисный_сбор",
      "Дата_оплаты",
      "Способ_оплаты",
      "Статус_счета",
    ]),
    ...missingAnalysis(orderItems, [
      "ID_позиции",
      "ID_заказа",
      "ID_блюда",
      "Название_блюда_на_момент_заказа",
      "Тип_блюда_на_момент_заказа",
      "Цена_за_единицу",
      "Количество",
      "Сумма_позиции",
      "Себестоимость_позиции",
      "Прибыль_позиции",
    ]),
  ];

  const outlierAnalysis = [
    iqrOutliers(billNumericDataset, "Итоговая_сумма"),
    iqrOutliers(billNumericDataset, "Сумма_скидки"),
    iqrOutliers(billNumericDataset, "Сервисный_сбор"),
    iqrOutliers(orderItemNumericDataset, "Сумма_позиции"),
    iqrOutliers(orderItemNumericDataset, "Цена_за_единицу"),
    iqrOutliers(orderItemNumericDataset, "Количество"),
    iqrOutliers(orderItemNumericDataset, "Себестоимость_позиции"),
    iqrOutliers(orderItemNumericDataset, "Прибыль_позиции"),
  ];

  const logTransformAnalysis = paidBills.map((bill) => ({
    Итоговая_сумма: toNumber(bill["Итоговая_сумма"]),
    Лог_итоговой_суммы: round(
      Math.log(toNumber(bill["Итоговая_сумма"]) + 1)
    ),
  }));

  return {
    generalKpi,
    dataQuality,
    dailyRevenue,
    revenueByDishType,
    topDishes,
    waiterPerformance,
    revenueByWeekday,
    paymentMethods,
    clientSegments,
    hallTableAnalysis,
    descriptiveStatistics,
    missingValues,
    outlierAnalysis,
    logTransformAnalysis,
  };
}

module.exports = {
  buildAnalysis,
};