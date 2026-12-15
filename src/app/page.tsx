import { redirect } from "next/navigation";
import { getCurrentEmployee } from "@/lib/auth/session";

export default async function RootPage() {
  const employee = await getCurrentEmployee();
  if (employee && employee.status === "ACTIVE" && employee.emailVerified) {
    redirect("/dashboard");
  }
  redirect("/auth/sign-in");
}
