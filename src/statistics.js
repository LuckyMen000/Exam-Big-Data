const ss = require("simple-statistics");

function toNumber(value) {
  if (value === null || value === undefined || value === "") return 0;

  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}

function round(value, digits = 2) {
  return Number(Number(value || 0).toFixed(digits));
}

function getNumericValues(rows, field) {
  return (rows || [])
    .map((row) => toNumber(row[field]))
    .filter((value) => Number.isFinite(value));
}

function descriptiveStats(rows, fields) {
  return fields.map((field) => {
    const values = getNumericValues(rows, field);

    if (!values.length) {
      return {
        Признак: field,
        count: 0,
        mean: 0,
        std: 0,
        min: 0,
        q1: 0,
        median: 0,
        q3: 0,
        max: 0,
      };
    }

    return {
      Признак: field,
      count: values.length,
      mean: round(ss.mean(values)),
      std: round(values.length > 1 ? ss.standardDeviation(values) : 0),
      min: round(ss.min(values)),
      q1: round(ss.quantile(values, 0.25)),
      median: round(ss.median(values)),
      q3: round(ss.quantile(values, 0.75)),
      max: round(ss.max(values)),
    };
  });
}

function missingAnalysis(rows, fields) {
  return fields.map((field) => {
    const missing = (rows || []).filter((row) => {
      const value = row[field];

      return value === null || value === undefined || value === "";
    }).length;

    return {
      Признак: field,
      Пропусков: missing,
      Доля_пропусков_процент: rows && rows.length ? round((missing * 100) / rows.length) : 0,
    };
  });
}

function iqrOutliers(rows, field) {
  const values = getNumericValues(rows, field).sort((a, b) => a - b);

  if (!values.length) {
    return {
      Признак: field,
      Q1: 0,
      Q3: 0,
      IQR: 0,
      Нижняя_граница: 0,
      Верхняя_граница: 0,
      Выбросов: 0,
      Доля_процент: 0,
    };
  }

  const q1 = ss.quantile(values, 0.25);
  const q3 = ss.quantile(values, 0.75);
  const iqr = q3 - q1;

  const lower = q1 - 1.5 * iqr;
  const upper = q3 + 1.5 * iqr;

  const outliers = values.filter((value) => value < lower || value > upper);

  return {
    Признак: field,
    Q1: round(q1),
    Q3: round(q3),
    IQR: round(iqr),
    Нижняя_граница: round(lower),
    Верхняя_граница: round(upper),
    Выбросов: outliers.length,
    Доля_процент: round((outliers.length * 100) / values.length),
  };
}

function iqrOutlierAnalysis(rows, fields) {
  return fields.map((field) => iqrOutliers(rows, field));
}

function logTransform(rows, fields) {
  return (rows || []).map((row, index) => {
    const result = {
      index: index + 1,
    };

    for (const field of fields) {
      const value = toNumber(row[field]);

      result[field] = round(value);
      result[`log_${field}`] = value > -1 ? round(Math.log(value + 1), 4) : null;
    }

    return result;
  });
}

function correlation(xValues, yValues) {
  const pairs = [];

  for (let i = 0; i < Math.min(xValues.length, yValues.length); i++) {
    const x = toNumber(xValues[i]);
    const y = toNumber(yValues[i]);

    if (Number.isFinite(x) && Number.isFinite(y)) {
      pairs.push([x, y]);
    }
  }

  if (pairs.length < 2) return 0;

  const xs = pairs.map((p) => p[0]);
  const ys = pairs.map((p) => p[1]);

  const xStd = ss.standardDeviation(xs);
  const yStd = ss.standardDeviation(ys);

  if (xStd === 0 || yStd === 0) return 0;

  return round(ss.sampleCorrelation(xs, ys), 4);
}

function correlationMatrix(rows, fields) {
  return fields.map((fieldX) => {
    const row = {
      Признак: fieldX,
    };

    for (const fieldY of fields) {
      row[fieldY] = correlation(
        (rows || []).map((item) => item[fieldX]),
        (rows || []).map((item) => item[fieldY])
      );
    }

    return row;
  });
}

module.exports = {
  descriptiveStats,
  missingAnalysis,
  iqrOutliers,
  iqrOutlierAnalysis,
  logTransform,
  correlationMatrix,
};