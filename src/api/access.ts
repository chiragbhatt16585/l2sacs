import { apiGet, ApiError, assertOk } from './client';
import { saveAccessInfo, type AccessInfo } from '../utils/storage';

/**
 * GET /l2s/api/getMyAccess
 *
 * No query or body params. Auth is only via headers:
 *   Authentication: <token from l2sLogin>
 *   X-Token-Refresh: 1
 */
export async function getMyAccess(token?: string): Promise<AccessInfo> {
  const response = await apiGet<AccessInfo>('/getMyAccess', undefined, {
    token,
  });
  assertOk(response, response.message || 'Could not load access permissions.');

  if (!response.data) {
    throw new ApiError('Access data missing from server response.');
  }

  const access: AccessInfo = {
    ...response.data,
    perms: response.data.perms || {},
  };

  await saveAccessInfo(access);
  return access;
}
