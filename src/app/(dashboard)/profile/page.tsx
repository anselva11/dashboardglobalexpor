import { requireEmployee } from "@/lib/auth/session";
import { ProfileClient } from "@/components/profile/profile-client";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const employee = await requireEmployee();
  return <ProfileClient employee={employee} />;
}
