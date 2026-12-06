export const DEMO_TESTER_ROLE = "DEMO_TESTER" as const;

export const DEMO_DOWNLOAD_BLOCKED_MSG =
  "Tài khoản Demo Tester chỉ dùng để trải nghiệm các tính năng của shop, không được phép tải file sản phẩm thật về máy.";

export const DEMO_TESTER_MAX_BALANCE = 20_000_000;
export const DEMO_TESTER_MAX_TICKETS = 50;

export function isDemoTesterRole(role: unknown): boolean {
  return String(role || "").trim().toUpperCase() === DEMO_TESTER_ROLE;
}
