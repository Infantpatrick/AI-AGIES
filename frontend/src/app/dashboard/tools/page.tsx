import { redirect } from "next/navigation";

export default function LegacyToolsRedirect() {
  redirect("/dashboard/sandbox");
}
