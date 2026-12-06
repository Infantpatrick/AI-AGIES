import { redirect } from "next/navigation";

export default function LegacyKnowledgeRedirect() {
  redirect("/dashboard/library");
}
