import { useAppStore } from '../store/useAppStore';
import { useOrganizations } from './useOrganization';
import { useProjects } from './useProjects';

/** The names of the organization and project being worked in, for page text. */
export function useCurrentNames(): { organization: string; project: string } {
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  const projectId = useAppStore((state) => state.currentProjectId);
  const organizations = useOrganizations().data?.organizations ?? [];
  const projects = useProjects(organizationId).data?.projects ?? [];
  return {
    organization: organizations.find((o) => o.id === organizationId)?.name ?? 'the organization',
    project: projects.find((p) => p.id === projectId)?.name ?? 'this project',
  };
}
