import type { Metadata } from "next";
import { DocumentsScreen } from "@/components/documents-screen";
import { TopBar } from "@/components/top-bar";
import { requirePageUser } from "@/lib/page-user";

export const metadata: Metadata = { title: "Documents" };

export default async function DocumentsPage() {
  const user = await requirePageUser();
  return (
    <>
      <TopBar userName={user.name} />
      <DocumentsScreen />
    </>
  );
}
