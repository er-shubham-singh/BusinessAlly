"use client";

import React, { useEffect, useState } from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { useUI } from "@/lib/ui-context";

interface UserRow {
  _id: string;
  name: string;
  email: string;
  role: string;
  credits: number;
  projectSlots: number;
  isEmailVerified: boolean;
  isActive: boolean;
}

function UsersInner() {
  const { toast } = useUI();
  const [users, setUsers] = useState<UserRow[]>([]);
  const load = () => {
    apiFetch<{ items: UserRow[] }>("/admin/users").then((d) => setUsers(d.items || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const toggleVerify = async (u: UserRow) => {
    await apiFetch(`/admin/users/${u._id}`, { method: "PUT", body: JSON.stringify({ isEmailVerified: !u.isEmailVerified }) });
    toast("User updated.", "success");
    load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Manage Users</h1>
      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Email</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Credits / Slots</th>
              <th className="px-4 py-2.5">Verified</th>
              <th className="px-4 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="px-4 py-3 font-semibold">{u.name}</td>
                <td className="px-4 py-3 text-slate-500">{u.email}</td>
                <td className="px-4 py-3 uppercase text-[10px] font-bold">{u.role}</td>
                <td className="px-4 py-3">{u.credits} cr / {u.projectSlots} slots</td>
                <td className="px-4 py-3">{u.isEmailVerified ? "Verified" : "Unverified"}</td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => toggleVerify(u)} className="text-[#1d5744] font-semibold hover:underline">
                    {u.isEmailVerified ? "Unverify" : "Verify"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Accounts & roles" links={ADMIN_NAV}>
        <UsersInner />
      </PanelShell>
    </PanelAccessGate>
  );
}
