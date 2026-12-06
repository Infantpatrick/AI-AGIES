import { redirect } from "next/navigation";

export default function LegacyConversationsRedirect() {
  redirect("/dashboard/chat");
}
