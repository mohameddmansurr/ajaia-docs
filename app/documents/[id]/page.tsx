import { forbidden, notFound } from "next/navigation";
import { DocumentScreen } from "@/components/document-screen";
import { authorize } from "@/lib/access";
import { HttpError } from "@/lib/http";
import { requirePageUser } from "@/lib/page-user";

// There is deliberately no loading.tsx above this page: once a fallback has streamed, the
// status is already 200 and a refused user could no longer get a real 403.
export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const status = await authorize(id, user.id, "open").then(
    () => 200,
    (e) => {
      if (e instanceof HttpError) return e.status;
      throw e;
    },
  );
  if (status === 403) forbidden();
  if (status === 404) notFound();
  return <DocumentScreen id={id} />;
}
