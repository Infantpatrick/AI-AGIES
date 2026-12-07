import { redirect } from "next/navigation";

export default function LegacyAgentsRedirect() {
  redirect("/dashboard/sandbox");
}
