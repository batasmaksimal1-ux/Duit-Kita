import { FinanceApp } from "@/components/FinanceApp";
import { isPinEnabled } from "@/lib/auth";
import { getDashboardData } from "@/lib/sheets";
import type { DashboardData } from "@/types/finance";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const currentMonth = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  })
    .format(new Date())
    .slice(0, 7);

  let initialData: DashboardData | null = null;
  let initialError = "";

  try {
    initialData = await getDashboardData();
  } catch (err) {
    initialError =
      err instanceof Error ? err.message : "Gagal memuat Google Sheets";
  }

  return (
    <FinanceApp
      initialData={initialData}
      initialError={initialError}
      currentMonth={currentMonth}
      pinEnabled={isPinEnabled()}
    />
  );
}
