import { filler, layout, random } from "./fixture-pages.mjs";

export const REPORT_FIGURE = "4,812";

export function reportPage() {
  const next = random(11);
  const districts = new Map([
    [5, "Southern"],
    [16, "Eastern"],
    [27, "Western"],
    [38, "Central"],
  ]);
  const paragraphs = Array.from({ length: 70 }, (_, index) => {
    if (index === 52)
      return `<p>In 1911 the Northern District used ${REPORT_FIGURE} litres of lamp oil across its eleven stations. ${filler(next, 3)}</p>`;
    const district = districts.get(index);
    if (district)
      return `<p>In 1911 the ${district} District used ${3000 + Math.floor(next() * 1500)} litres of lamp oil. ${filler(next, 4)}</p>`;
    return `<p>${filler(next, 6)}</p>`;
  });
  return layout(
    "Annual report of the Lighthouse Board, 1911",
    `<article><h1>Annual report of the Lighthouse Board, 1911</h1>${paragraphs.join("")}</article>`,
  );
}

const CATEGORIES = ["Fuel", "Tolls", "Meals", "Parking", "Supplies", "Repairs"];

const ledgerRows = (() => {
  const next = random(23);
  return Array.from({ length: 240 }, (_, index) => ({
    date: `2026-${String(1 + (index % 12)).padStart(2, "0")}-${String(1 + (index % 28)).padStart(2, "0")}`,
    category: CATEGORIES[Math.floor(next() * CATEGORIES.length)],
    amount: Math.round(next() * 9000 + 500) / 100,
  }));
})();

export function ledgerTotal(category) {
  const cents = ledgerRows
    .filter((row) => row.category === category)
    .reduce((sum, row) => sum + Math.round(row.amount * 100), 0);
  return (cents / 100).toFixed(2);
}

export function ledgerPage() {
  const rows = ledgerRows
    .map(
      (row) =>
        `<tr><td>${row.date}</td><td>${row.category}</td><td>${row.amount.toFixed(2)}</td></tr>`,
    )
    .join("");
  return layout(
    "Expense ledger",
    `<h1>Expense ledger</h1><table><thead><tr><th>Date</th><th>Category</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>`,
  );
}
