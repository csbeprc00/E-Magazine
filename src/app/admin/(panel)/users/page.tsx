import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { updateUserAction } from "@/app/admin/actions";
import CreateUserForm from "@/components/admin/CreateUserForm";
import { Card, Notice, inputCls } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ saved?: string; error?: string }> };

export default async function UsersPage({ searchParams }: Props) {
  const me = await requireAdmin();
  const { saved, error } = await searchParams;
  const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Users</h1>
      {saved && <Notice>Saved.</Notice>}
      {error === "self" && <Notice kind="error">You can’t change your own role or disable yourself.</Notice>}
      {error === "password" && <Notice kind="error">Password must be at least 12 characters.</Notice>}

      <Card title="Add a user">
        <CreateUserForm />
      </Card>

      <Card title="All users">
        <div className="divide-y divide-[#eef2ef]">
          {users.map((u) => (
            <div key={u.id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="font-semibold">
                  {u.name} {u.id === me.id && <span className="text-xs text-[#5b6660]">(you)</span>}
                  {!u.active && <span className="ml-2 rounded bg-red-50 px-2 py-0.5 text-xs text-red-700">Disabled</span>}
                </div>
                <div className="text-sm text-[#5b6660]">
                  {u.email} · {u.role === "ADMIN" ? "Admin" : "Editor"}
                  {u.lastLoginAt && ` · last login ${u.lastLoginAt.toLocaleDateString("en-GB")}`}
                </div>
              </div>
              {u.id !== me.id && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <form action={updateUserAction} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="op" value="role" />
                    <select name="role" defaultValue={u.role} className={`${inputCls} mt-0 w-28 py-1`}>
                      <option value="EDITOR">Editor</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                    <button className="rounded-md border px-2 py-1 hover:border-[#00A63E]">Set</button>
                  </form>
                  <form action={updateUserAction} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="op" value="password" />
                    <input name="password" placeholder="New password" minLength={12} required className={`${inputCls} mt-0 w-36 py-1`} />
                    <button className="rounded-md border px-2 py-1 hover:border-[#00A63E]">Reset</button>
                  </form>
                  <form action={updateUserAction}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="op" value="toggle" />
                    <button className={`rounded-md border px-2 py-1 ${u.active ? "text-red-700 hover:bg-red-50" : "text-[#008532] hover:bg-[#eef8f1]"}`}>
                      {u.active ? "Disable" : "Enable"}
                    </button>
                  </form>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
