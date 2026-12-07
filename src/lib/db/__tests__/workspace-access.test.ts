import { describe, it, expect } from 'vitest';
import {
  DEFAULT_LOCAL_WORKSPACE,
  resolveAssignedCloudWorkspace,
  getVisibleWorkspaces,
  isWorkspaceSwitchAllowed,
} from '../workspace-access';

describe('workspace-access policy', () => {
  it('enters the first assigned cloud workspace when currently on local default', () => {
    expect(resolveAssignedCloudWorkspace(DEFAULT_LOCAL_WORKSPACE, ['urbaneja-anz'])).toBe('urbaneja-anz');
    expect(resolveAssignedCloudWorkspace(DEFAULT_LOCAL_WORKSPACE, ['guanta-anz', 'urbaneja-anz'])).toBe('guanta-anz');
  });

  it('keeps the active cloud workspace if it is already assigned', () => {
    expect(resolveAssignedCloudWorkspace('urbaneja-anz', ['guanta-anz', 'urbaneja-anz'])).toBe('urbaneja-anz');
  });

  it('switches away from an unassigned workspace to the user assigned workspace', () => {
    expect(resolveAssignedCloudWorkspace('other-ws', ['urbaneja-anz'])).toBe('urbaneja-anz');
  });

  it('hides offline/local workspaces from visible list while authenticated', () => {
    expect(getVisibleWorkspaces(true, ['minutasdb', 'local-2'], ['urbaneja-anz'])).toEqual(['urbaneja-anz']);
    expect(getVisibleWorkspaces(false, ['minutasdb', 'local-2'], ['urbaneja-anz'])).toEqual(['minutasdb', 'local-2']);
  });

  it('blocks switching to offline or unassigned workspaces while authenticated, and allows local after logout', () => {
    expect(isWorkspaceSwitchAllowed(DEFAULT_LOCAL_WORKSPACE, true, ['urbaneja-anz'])).toBe(false);
    expect(isWorkspaceSwitchAllowed('local-custom', true, ['urbaneja-anz'])).toBe(false);
    expect(isWorkspaceSwitchAllowed('urbaneja-anz', true, ['urbaneja-anz'])).toBe(true);
    expect(isWorkspaceSwitchAllowed('guanta-anz', true, ['urbaneja-anz', 'guanta-anz'])).toBe(true);

    // After closing session (unauthenticated), local workspaces are allowed again
    expect(isWorkspaceSwitchAllowed(DEFAULT_LOCAL_WORKSPACE, false, [])).toBe(true);
    expect(isWorkspaceSwitchAllowed('local-custom', false, [])).toBe(true);
  });
});
