export type DeliveryItem = { menuItemName: string; gameItemName: string | null; quantityPerUnit: number };

export function parseDeliveryItems(value: unknown): DeliveryItem[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new Error("送餐品項資料格式異常。");
  return value.map((item: unknown) => {
    if (!item || typeof item !== "object" || !("menuItemName" in item) || typeof item.menuItemName !== "string" ||
      !("quantityPerUnit" in item) || typeof item.quantityPerUnit !== "number" || !Number.isSafeInteger(item.quantityPerUnit) || item.quantityPerUnit < 1 ||
      !("gameItemName" in item) || (item.gameItemName !== null && typeof item.gameItemName !== "string")) throw new Error("送餐品項資料格式異常。");
    return { menuItemName: item.menuItemName, gameItemName: item.gameItemName, quantityPerUnit: item.quantityPerUnit };
  });
}

export function DeliveryItems({ items }: { items: DeliveryItem[] }) {
  const names = items.flatMap(item => item.gameItemName ? [item.gameItemName] : []);
  if (!names.length) return null;
  return <div>{names.map((name, index) =>
    <span key={`${name}-${index}`}>{index > 0 ? "、" : ""}{name}</span>)}</div>;
}
