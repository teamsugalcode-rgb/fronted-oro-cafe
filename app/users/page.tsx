'use client';

import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { usePageState } from '@/hooks/use-pagination';
import { rolesApi, usersApi } from '@/lib/resources';
import { useAuthStore } from '@/store/auth-store';
import type { User } from '@/types';

export default function UsersPage() {
  const { ready } = useRequireAuth('users.manage');
  const qc = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const { page, setPage, pageSize, setPageSize } = usePageState();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['users', 'page', page, pageSize],
    queryFn: () => usersApi.page({ page, pageSize }),
    enabled: ready,
    placeholderData: keepPreviousData,
  });
  const users = data?.data;
  const { data: roles, refetch: refetchRoles } = useQuery({ queryKey: ['roles'], queryFn: rolesApi.list, enabled: ready });

  const closeCreate = () => setModalOpen(false);
  const closeEdit = () => setEditing(null);

  const createMutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => {
      toast.success('User created');
      qc.invalidateQueries({ queryKey: ['users'] });
      closeCreate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create user'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<User> & { roleIds?: string[]; password?: string } }) =>
      usersApi.update(id, data),
    onSuccess: (updated: User) => {
      toast.success('User updated');
      qc.invalidateQueries({ queryKey: ['users'] });
      closeEdit();
      if (currentUser?.id === updated.id) {
        setUser({
          id: updated.id,
          username: updated.username,
          email: updated.email,
          fullName: updated.fullName,
          roles: updated.userRoles?.map((ur) => ur.role.name) ?? currentUser.roles,
          permissions: currentUser.permissions,
        });
      }
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update user'),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => usersApi.remove(id),
    onSuccess: (result: { deactivated?: boolean }) => {
      toast.success(
        result?.deactivated
          ? 'User deactivated (has transaction history)'
          : 'User removed',
      );
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove user'),
  });

  const handleRemove = (u: User) => {
    if (currentUser?.id === u.id) {
      toast.error('You cannot remove your own account');
      return;
    }
    if (!confirm(`Remove "${u.fullName}"?`)) return;
    removeMutation.mutate(u.id);
  };

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader
        title="Users"
        description="Team members who can access the system, and their roles."
        onRefresh={() => Promise.all([refetch(), refetchRoles()])}
        action={
          <button className="btn-accent" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> New User
          </button>
        }
      />

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Name</th>
              <th>Username</th>
              <th>Email</th>
              <th>Roles</th>
              <th>Status</th>
              <th className="w-24">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={6} />}
            {!isLoading && users?.length === 0 && (
              <tr><td colSpan={6} className="text-center text-black/40 py-8">No users found.</td></tr>
            )}
            {users?.map((u) => (
              <tr key={u.id}>
                <td className="font-medium">{u.fullName}</td>
                <td className="text-black/60">{u.username}</td>
                <td className="text-black/60">{u.email}</td>
                <td className="text-black/60">
                  {u.userRoles?.map((ur) => ur.role.name).join(', ') || '—'}
                </td>
                <td>
                  <span className={`badge ${u.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-black/10 text-black/50'}`}>
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setEditing(u)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-black/40 hover:bg-brand-50 hover:text-ink"
                      title="Edit"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => handleRemove(u)}
                      disabled={removeMutation.isPending || currentUser?.id === u.id}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-black/40 hover:bg-danger-50 hover:text-red-600 disabled:opacity-30 disabled:hover:text-black/40"
                      title="Remove"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination
          page={page}
          pageSize={pageSize}
          total={data?.total ?? 0}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      <Modal open={modalOpen} onClose={closeCreate} title="New User">
        <UserForm
          roles={roles || []}
          onSubmit={(d) => {
            if (!d.password) return;
            createMutation.mutate({
              username: d.username,
              email: d.email,
              fullName: d.fullName,
              password: d.password,
              roleIds: d.roleIds,
            });
          }}
          onCancel={closeCreate}
          submitting={createMutation.isPending}
        />
      </Modal>

      <Modal open={!!editing} onClose={closeEdit} title="Edit User">
        {editing && (
          <UserForm
            key={editing.id}
            initial={editing}
            roles={roles || []}
            onSubmit={(d) =>
              updateMutation.mutate({
                id: editing.id,
                data: {
                  username: d.username,
                  email: d.email,
                  fullName: d.fullName,
                  roleIds: d.roleIds,
                  isActive: d.isActive,
                  ...(d.password ? { password: d.password } : {}),
                },
              })
            }
            onCancel={closeEdit}
            submitting={updateMutation.isPending}
            submitLabel="Save Changes"
          />
        )}
      </Modal>
    </AppShell>
  );
}

function UserForm({
  roles,
  onSubmit,
  onCancel,
  submitting,
  initial,
  submitLabel = 'Create User',
}: {
  roles: Array<{ id: string; name: string }>;
  onSubmit: (d: {
    username: string;
    email: string;
    fullName: string;
    password?: string;
    roleIds: string[];
    isActive?: boolean;
  }) => void;
  onCancel: () => void;
  submitting: boolean;
  initial?: User;
  submitLabel?: string;
}) {
  const [form, setForm] = useState({
    username: initial?.username || '',
    email: initial?.email || '',
    fullName: initial?.fullName || '',
    password: '',
    isActive: initial?.isActive ?? true,
  });
  const [roleIds, setRoleIds] = useState<string[]>(
    initial?.userRoles?.map((ur) => ur.role.id) || [],
  );
  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const toggleRole = (id: string) =>
    setRoleIds((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          username: form.username,
          email: form.email,
          fullName: form.fullName,
          roleIds,
          ...(initial ? { isActive: form.isActive } : {}),
          ...(form.password ? { password: form.password } : {}),
        });
      }}
      className="space-y-4"
    >
      <div>
        <label className="label">Full Name</label>
        <input className="input" value={form.fullName} onChange={set('fullName')} required />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Username</label>
          <input className="input" value={form.username} onChange={set('username')} required />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" value={form.email} onChange={set('email')} required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="user-password">{initial ? 'Reset password' : 'Temporary password'}</label>
        <input
          id="user-password"
          className="input"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
          required={!initial}
          minLength={6}
        />
        {initial && <p className="mt-1 text-xs text-muted">Leave blank to keep the current password. Setting one signs them out everywhere.</p>}
      </div>
      <div>
        <label className="label">Roles</label>
        <div className="flex flex-wrap gap-2">
          {roles.map((r) => (
            <button
              type="button"
              key={r.id}
              onClick={() => toggleRole(r.id)}
              className={`badge min-h-[36px] border px-3 ${
                roleIds.includes(r.id) ? 'bg-brand-500 text-white border-brand-500' : 'border-black/10 text-black/60'
              }`}
            >
              {r.name}
            </button>
          ))}
        </div>
      </div>
      {initial && (
        <div>
          <label className="label">Status</label>
          <select
            className="input"
            value={form.isActive ? 'true' : 'false'}
            onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.value === 'true' }))}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      )}
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onCancel} className="btn-outline flex-1" disabled={submitting}>
          Cancel
        </button>
        <button type="submit" disabled={submitting} className="btn-accent flex-1">
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
