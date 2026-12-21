import { readJson, updateJson } from "./json-db";
import type {
  AgentRole,
  NotificationAudience,
  StaffNotification,
  SubmissionType,
} from "./types";

const FILE = "notifications.json";
const MAX_NOTIFICATIONS = 500;

type NotificationsFile = { notifications: StaffNotification[] };
const empty = (): NotificationsFile => ({ notifications: [] });

/** Which queue owns a new ticket. Admin always sees everything. */
export function audienceForSubmissionType(type: SubmissionType): NotificationAudience {
  switch (type) {
    case "order":
    case "sell_item":
    case "host_application":
    case "provider_application":
    case "mechanic_booking":
    case "rental_booking":
    case "license_help":
      return "ops";
    default:
      return "sales";
  }
}

export function hrefForSubmissionType(type: SubmissionType): string {
  switch (type) {
    case "order":
      return "/dashboard/orders";
    case "sell_item":
      return "/dashboard/sell-requests";
    case "host_application":
      return "/dashboard/hosts";
    case "provider_application":
      return "/dashboard/providers";
    case "mechanic_booking":
      return "/dashboard/mechanics";
    case "rental_booking":
      return "/dashboard/bookings";
    case "license_help":
      return "/dashboard/licenses";
    default:
      return "/dashboard";
  }
}

function audiencesForRole(role: AgentRole): NotificationAudience[] {
  if (role === "admin") return ["admin", "sales", "ops"];
  if (role === "ops_agent") return ["ops"];
  return ["sales"];
}

export async function createStaffNotification(
  input: Omit<StaffNotification, "id" | "createdAt" | "readAt">,
): Promise<StaffNotification> {
  const entry: StaffNotification = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  await updateJson(FILE, empty, (data) => ({
    notifications: [...data.notifications, entry].slice(-MAX_NOTIFICATIONS),
  }));
  return entry;
}

export async function getNotificationsForRole(
  role: AgentRole,
  limit = 50,
): Promise<{ notifications: StaffNotification[]; unread: number }> {
  const data = await readJson(FILE, empty);
  const visible = data.notifications
    .filter((n) => audiencesForRole(role).includes(n.audience))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    notifications: visible.slice(0, limit),
    unread: visible.filter((n) => !n.readAt).length,
  };
}

/** Mark one notification (or all visible ones) as read for this role. */
export async function markNotificationsRead(
  role: AgentRole,
  id?: string,
): Promise<number> {
  const audiences = audiencesForRole(role);
  const stamp = new Date().toISOString();
  let changed = 0;
  await updateJson(FILE, empty, (data) => ({
    notifications: data.notifications.map((n) => {
      if (n.readAt || !audiences.includes(n.audience)) return n;
      if (id && n.id !== id) return n;
      changed += 1;
      return { ...n, readAt: stamp };
    }),
  }));
  return changed;
}
