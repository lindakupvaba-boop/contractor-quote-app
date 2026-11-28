/** Years offered in filters: next year down to the first year the portal was used. */
export const yearOptions = (from = 2024) => {
  const now = new Date().getFullYear();
  return Array.from({ length: now - from + 2 }, (_, i) => now + 1 - i);
};
