import { createClient } from "@/lib/supabase/server";

const DEFAULT_TIMEZONE = "Asia/Jakarta";

export async function getOwnerTimezone(ownerId?: string): Promise<string> {
  const supabase = await createClient();

  let resolvedOwnerId = ownerId;

  if (!resolvedOwnerId) {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error("Unauthorized");
    }

    resolvedOwnerId = user.id;
  }

  const { data, error } = await supabase
    .from("owner_settings")
    .select("timezone")
    .eq("owner_id", resolvedOwnerId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  const timezone = data?.timezone || DEFAULT_TIMEZONE;

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    });

    return timezone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function getDateInTimezone(date: Date, timezone: string): string {
  const formatDate = (targetTimezone: string) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: targetTimezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    if (!year || !month || !day) {
      throw new Error("Gagal mendapatkan tanggal berdasarkan timezone");
    }

    return `${year}-${month}-${day}`;
  };

  try {
    return formatDate(timezone);
  } catch {
    // Fallback jika timezone tidak valid.
    return formatDate(DEFAULT_TIMEZONE);
  }
}

export async function getOwnerToday(ownerId?: string): Promise<string> {
  const timezone = await getOwnerTimezone(ownerId);
  return getDateInTimezone(new Date(), timezone);
}

export function getMonthKey(date: string): string {
  return date.slice(0, 7);
}

export function getDaysOverdue(dueDate: string, today: string): number {
  const [dueYear, dueMonth, dueDay] = dueDate.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = today.split("-").map(Number);

  const dueTimestamp = Date.UTC(dueYear, dueMonth - 1, dueDay);

  const todayTimestamp = Date.UTC(todayYear, todayMonth - 1, todayDay);

  return Math.max(0, Math.floor((todayTimestamp - dueTimestamp) / 86_400_000));
}
