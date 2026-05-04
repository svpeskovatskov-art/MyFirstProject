const pad = (value: number, size: number) => String(value).padStart(size, "0");

export const formatOrderNumber = (orderId: string, createdAt: number) => {
  const date = new Date(createdAt);
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1, 2);
  const dd = pad(date.getDate(), 2);
  const compactDate = `${yyyy}${mm}${dd}`;
  const suffix = orderId.replace(/-/g, "").slice(0, 6).toUpperCase();
  return `AH-${compactDate}-${suffix}`;
};
