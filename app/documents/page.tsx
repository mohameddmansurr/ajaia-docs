import { requirePageUser } from "@/lib/page-user";

export default async function DocumentsPage() {
  const user = await requirePageUser();
  return <main className="page"><h1>{user.name}</h1></main>;
}
