import { requireUser } from "@/lib/auth";
import PasswordForm from "@/components/admin/PasswordForm";
import { Card } from "@/components/admin/ui";

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">My account</h1>
      <Card>
        <div className="text-sm">
          <div><span className="text-[#5b6660]">Name:</span> {user.name}</div>
          <div><span className="text-[#5b6660]">Email:</span> {user.email}</div>
          <div><span className="text-[#5b6660]">Role:</span> {user.role === "ADMIN" ? "Admin" : "Editor"}</div>
        </div>
      </Card>
      <Card title="Change password">
        <PasswordForm />
      </Card>
    </div>
  );
}
