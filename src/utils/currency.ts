export const money = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 ? 2 : 0,
  }).format(amount);

export const toPaise = (amount: number) => Math.round(amount * 100);
