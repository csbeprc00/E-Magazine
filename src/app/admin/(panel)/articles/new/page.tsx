import { redirect } from "next/navigation";

// Items are created only by splitting an issue PDF, so there is no "new article" page.
export default function NewArticlePage() {
  redirect("/admin/issues");
}
