export type Example = { features: number[]; liked: boolean };
export function predict(w: number[], features: number[]) {
  const z = features.reduce((sum, x, i) => sum + x * (w[i + 1] || 0), w[0] || 0);
  return 1 / (1 + Math.exp(-z));
}
export function loss(rows: Example[], w: number[], lambda = 0.02) {
  const entropy = rows.reduce((sum, row) => {
    const p = Math.max(1e-12, Math.min(1 - 1e-12, predict(w, row.features)));
    return sum - Math.log(row.liked ? p : 1 - p);
  }, 0);
  return (
    entropy / Math.max(1, rows.length) + (lambda * w.slice(1).reduce((sum, x) => sum + x * x, 0)) / 2
  );
}
export function train(rows: Example[], rate = 0.25, iterations = 160, lambda = 0.02) {
  if (!rows.length) return [];
  const w = Array(rows[0].features.length + 1).fill(0) as number[];
  for (let i = 0; i < Math.min(1000, iterations); i++) {
    const grad = w.map((v, j) => (j ? v * lambda : 0));
    for (const row of rows) {
      const error = (predict(w, row.features) - Number(row.liked)) / rows.length;
      grad[0] += error;
      row.features.forEach((v, j) => {
        grad[j + 1] += error * v;
      });
    }
    w.forEach((v, j) => {
      w[j] = v - rate * grad[j];
    });
  }
  return w;
}
