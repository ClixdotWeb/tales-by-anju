/** Password lengths. The shop admin can change prices, orders and coupons, so it needs a longer one. */
export const MIN_PASSWORD = 8;
export const MIN_ADMIN_PASSWORD = 12;
export const MAX_PASSWORD = 72; // bcrypt only uses the first 72 bytes
export const minPasswordFor = (role: "customer" | "admin" | undefined | null) => (role === "admin" ? MIN_ADMIN_PASSWORD : MIN_PASSWORD);
