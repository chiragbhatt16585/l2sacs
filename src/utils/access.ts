import type { AccessInfo } from './storage';

/**
 * Match the web ACS AccessService.can('module.action') check:
 * catalog key = l2sacs_<module>, action bit masked against perms.
 * Superadmins pass all checks.
 */
export function can(
  access: AccessInfo | null | undefined,
  permission: string,
): boolean {
  if (!access) {
    return false;
  }
  if (access.superadmin) {
    return true;
  }

  const [module, action] = permission.split('.');
  if (!module || !action) {
    return false;
  }

  const catalogKey = `l2sacs_${module}`;
  const catalog = access.catalog || [];
  const item = catalog.find(entry => entry.key === catalogKey);
  if (!item) {
    return false;
  }

  const bit =
    item.actions?.find(entry => entry.key === action)?.bit ?? 0;
  if (!bit) {
    return false;
  }

  const mask = Number(access.perms?.[catalogKey] || 0);
  return (mask & bit) === bit;
}

export function canAny(
  access: AccessInfo | null | undefined,
  ...permissions: string[]
) {
  return permissions.some(permission => can(access, permission));
}
