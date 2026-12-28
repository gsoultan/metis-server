/**
 * The organization's People page, rendered, with its reads stood in for.
 *
 * What is tested is the mockup's two columns: who each person reports to in
 * their main position, and the projects that can give them work, with the
 * ones past the third folded into a "+N" that names them.
 */
import { describe, expect, it, mock } from 'bun:test';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';

import type { OrganizationPerson } from '../domain/organizationPeople';

const stage: { people: OrganizationPerson[]; fields: { key: string; label: string; kind: string }[] } = { people: [], fields: [] };

const peopleHooks = await import('../hooks/useOrganizationPeople');
mock.module('../hooks/useOrganizationPeople', () => ({
  ...peopleHooks,
  useOrganizationPeople: () => ({
    data: { people: stage.people, pageInfo: { total: stage.people.length, page: 1, pageSize: 25, hasMore: false } },
    isLoading: false,
    error: null,
    refetch: () => {},
  }),
  useOrganizationGroups: () => ({ data: [], isLoading: false, error: null }),
}));

const fieldHooks = await import('../hooks/usePersonFields');
mock.module('../hooks/usePersonFields', () => ({
  ...fieldHooks,
  usePersonFields: () => ({ data: stage.fields, isLoading: false, error: null }),
}));

const { OrganizationPeople } = await import('./OrganizationPeople');

const person = (username: string, extra: Partial<OrganizationPerson> = {}): OrganizationPerson => ({
  id: `id-${username}`,
  username,
  display_name: username[0].toUpperCase() + username.slice(1),
  active: true,
  groups: [],
  ...extra,
});

const project = (name: string) => ({ id: `p-${name}`, name });

function render(): string {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <OrganizationPeople />
      </MantineProvider>
    </QueryClientProvider>,
  );
}

const textOf = (html: string) => html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the organization People page', () => {
  it('names who each person reports to and where they work', () => {
    stage.people = [
      person('budi', { reports_to: { id: 'id-agus', username: 'agus', display_name: 'Agus' }, projects: [project('Order fulfilment'), project('Purchasing')] }),
    ];
    const text = textOf(render());
    expect(text).toContain('Reports to');
    expect(text).toContain('Works in projects');
    expect(text).toContain('Agus');
    expect(text).toContain('Order fulfilment');
    expect(text).toContain('Purchasing');
  });

  it('folds the projects past the third into one that names them', () => {
    stage.people = [person('rina', { projects: ['A', 'B', 'C', 'D', 'E'].map(project) })];
    const html = render();
    expect(textOf(html)).toContain('+2 more : D, E');
  });

  it('shows the grade only when the organization keeps one', () => {
    stage.people = [person('agus', { fields: { grade: 'Manager' } })];
    stage.fields = [];
    expect(textOf(render())).not.toContain('Manager');
    stage.fields = [{ key: 'grade', label: 'Grade', kind: 'choice' }];
    const text = textOf(render());
    expect(text).toContain('Grade');
    expect(text).toContain('Manager');
    stage.fields = [];
  });

  it('marks nobody and nowhere, and an engine that sends neither', () => {
    stage.people = [person('tono')];
    const text = textOf(render());
    expect(text.match(/—/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });
});
