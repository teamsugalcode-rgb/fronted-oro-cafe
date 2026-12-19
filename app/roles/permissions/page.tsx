'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { rolesApi } from '@/lib/resources';
import type { Permission, Role } from '@/types';

export default function RolePermissionsPage() {
  const { ready } = useRequireAuth('roles.manage');
  const qc = useQueryClient();

  const { data: roles, isLoading: rolesLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: rolesApi.list,
    enabled: ready,
  });

  const { data: permissions, isLoading: permissionsLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: rolesApi.permissions,
    enabled: ready,
  });

  const [filter, setFilter] = useState('');
  const normalizedFilter = filter.trim().toLowerCase();

  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDescription, setNewGroupDescription] = useState('');
  const [newGroupPermissionIds, setNewGroupPermissionIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!roles) return;

    setDrafts(
      Object.fromEntries(
        roles.map((r) => [
          r.id,
          (r.rolePermissions ?? []).map((rp) => rp.permissionId),
        ]),
      ),
    );
  }, [roles]);

  const filteredPermissions = useMemo((): Permission[] => {
    if (!permissions) return [];
    if (!normalizedFilter) return permissions;

    return permissions.filter((p) => {
      const code = p.code.toLowerCase();
      const description = (p.description ?? '').toLowerCase();
      return code.includes(normalizedFilter) || description.includes(normalizedFilter);
    });
  }, [permissions, normalizedFilter]);

  const togglePermission = (roleId: string, permissionId: string) => {
    setDrafts((d) => {
      const current = new Set(d[roleId] ?? []);
      if (current.has(permissionId)) current.delete(permissionId);
      else current.add(permissionId);
      return { ...d, [roleId]: Array.from(current) };
    });
  };

  const toggleNewGroupPermission = (permissionId: string) => {
    setNewGroupPermissionIds((ids) =>
      ids.includes(permissionId) ? ids.filter((id) => id !== permissionId) : [...ids, permissionId],
    );
  };

  const [savingRoleId, setSavingRoleId] = useState<string | null>(null);

  const saveRole = async (role: Role) => {
    setSavingRoleId(role.id);
    try {
      await rolesApi.update(role.id, {
        name: role.name,
        description: role.description ?? undefined,
        permissionIds: drafts[role.id] ?? [],
      });
      toast.success(`Saved permissions for ${role.name}`);
      qc.invalidateQueries({ queryKey: ['roles'] });
    } catch (e: any) {
      toast.error(e?.response?.data?.message || `Failed to save ${role.name}`);
    } finally {
      setSavingRoleId(null);
    }
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newGroupName.trim();
    if (!name) {
      toast.error('Group name is required');
      return;
    }

    setCreating(true);
    try {
      await rolesApi.create({
        name,
        description: newGroupDescription.trim() || undefined,
        permissionIds: newGroupPermissionIds,
      });
      toast.success(`Created group ${name.toUpperCase()}`);
      setNewGroupName('');
      setNewGroupDescription('');
      setNewGroupPermissionIds([]);
      qc.invalidateQueries({ queryKey: ['roles'] });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to create group');
    } finally {
      setCreating(false);
    }
  };

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader
        title="Roles & Permissions"
        description="Create groups and configure which modules each group can access."
      />

      <form onSubmit={createGroup} className="card p-5 mb-6 space-y-4">
        <div>
          <div className="text-base font-semibold">Add new group</div>
          <p className="text-sm text-black/50 mt-1">
            Create a group like SHIFT_LEAD or TRAINEE, then assign module permissions.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Group name</label>
            <input
              className="input"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="e.g. Shift lead"
              required
            />
          </div>
          <div>
            <label className="label">Description</label>
            <input
              className="input"
              value={newGroupDescription}
              onChange={(e) => setNewGroupDescription(e.target.value)}
              placeholder="Optional"
            />
          </div>
        </div>

        <div>
          <label className="label mb-2 block">Permissions</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(permissions ?? []).map((p) => {
              const checked = newGroupPermissionIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className="flex items-center gap-2 px-3 py-2 rounded-md border border-black/[0.06] hover:bg-black/[0.02] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleNewGroupPermission(p.id)}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-black/80 truncate">{p.code}</div>
                    {p.description && (
                      <div className="text-[11px] text-black/45 truncate">{p.description}</div>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-accent w-full sm:w-auto" disabled={creating}>
            {creating ? 'Creating…' : 'Create group'}
          </button>
        </div>
      </form>

      <div className="card p-5 mb-6">
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="label">Filter permissions</label>
            <input
              className="input"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="e.g. orders.manage"
            />
          </div>
        </div>
      </div>

      {rolesLoading || permissionsLoading ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-6">
          {roles?.map((role) => (
            <div key={role.id} className="card p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="text-base font-semibold">{role.name}</div>
                  {role.description && (
                    <div className="text-sm text-black/50 mt-1">{role.description}</div>
                  )}
                </div>

                <button
                  className="btn-accent w-full sm:w-auto sm:shrink-0"
                  disabled={savingRoleId === role.id}
                  onClick={() => saveRole(role)}
                >
                  {savingRoleId === role.id ? 'Saving…' : 'Save'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {filteredPermissions.map((p) => {
                  const checked = (drafts[role.id] ?? []).includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 px-3 py-2 rounded-md border border-black/[0.06] hover:bg-black/[0.02] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(role.id, p.id)}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-mono text-black/80 truncate">{p.code}</div>
                        {p.description && (
                          <div className="text-[11px] text-black/45 truncate">{p.description}</div>
                        )}
                      </div>
                    </label>
                  );
                })}

                {filteredPermissions.length === 0 && (
                  <div className="text-sm text-black/40 col-span-full">No permissions match.</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
