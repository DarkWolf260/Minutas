export const DEFAULT_LOCAL_WORKSPACE = 'minutasdb';

/**
 * Resolves the workspace an authenticated user must enter.
 * - Keeps the current workspace if it is already among the user's assigned cloud workspaces.
 * - Otherwise switches directly to the first assigned cloud workspace.
 */
export function resolveAssignedCloudWorkspace(
  currentWorkspace: string,
  allowedCloudIds: string[]
): string | null {
  if (!allowedCloudIds || allowedCloudIds.length === 0) return null;
  if (allowedCloudIds.includes(currentWorkspace)) {
    return currentWorkspace;
  }
  return allowedCloudIds[0] ?? null;
}

/**
 * Returns the workspaces exposed in the UI.
 * - While authenticated, hides offline/local workspaces ('minutasdb', etc.) until sign-out.
 * - While signed out, exposes local offline workspaces.
 */
export function getVisibleWorkspaces(
  isAuthenticated: boolean,
  localWorkspaces: string[],
  allowedCloudIds: string[]
): string[] {
  if (isAuthenticated) {
    return allowedCloudIds;
  }
  return localWorkspaces;
}

/**
 * Checks whether switching to `targetWorkspace` is allowed.
 * - While authenticated, switching to local/offline workspaces or unassigned workspaces is blocked.
 * - While signed out, switching between local workspaces is allowed.
 */
export function isWorkspaceSwitchAllowed(
  targetWorkspace: string,
  isAuthenticated: boolean,
  allowedCloudIds: string[]
): boolean {
  if (!targetWorkspace) return false;
  if (!isAuthenticated) return true;
  if (targetWorkspace === DEFAULT_LOCAL_WORKSPACE) return false;
  if (allowedCloudIds.length > 0) {
    return allowedCloudIds.includes(targetWorkspace);
  }
  return true;
}
