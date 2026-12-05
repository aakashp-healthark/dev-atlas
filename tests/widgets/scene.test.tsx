import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SceneDataSchema } from '../../src/content/schema';
import { SceneDiagram } from '../../src/widgets/SceneDiagram';

const scene = {
  columns: 3,
  rows: 2,
  nodes: [
    { id: 'client', label: 'Client', kind: 'client', col: 0, row: 0 },
    { id: 'bot', label: 'Bot', kind: 'attacker', col: 0, row: 1 },
    { id: 'api', label: 'API', sub: 'rate limited', kind: 'server', col: 2, row: 0 },
  ],
  links: [
    { from: 'client', to: 'api' },
    { from: 'bot', to: 'api' },
  ],
  flows: [
    { path: ['client', 'api'], label: 'A normal request' },
    { path: ['bot', 'api'], label: 'A flood', status: 'blocked', start: 0.4 },
  ],
};

describe('SceneDiagram', () => {
  it('lists every request as text, with its route and outcome', () => {
    render(<SceneDiagram data={SceneDataSchema.parse(scene)} />);
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual([
      'A normal request: Client → API (reaches its target)',
      'A flood: Bot → API (is stopped)',
    ]);
  });

  it('pauses and plays the animation', async () => {
    const user = userEvent.setup();
    render(<SceneDiagram data={SceneDataSchema.parse(scene)} />);
    const button = screen.getByRole('button', { name: /Pause|Play/ });
    const first = button.textContent;
    await user.click(button);
    expect(button.textContent).not.toBe(first);
  });

  it('rejects nodes outside the grid and links to unknown nodes', () => {
    const outside = {
      ...scene,
      nodes: [...scene.nodes, { id: 'db', label: 'DB', kind: 'store', col: 3, row: 0 }],
    };
    expect(SceneDataSchema.safeParse(outside).success).toBe(false);

    const unknown = { ...scene, flows: [{ path: ['client', 'cache'], label: 'Lost' }] };
    expect(SceneDataSchema.safeParse(unknown).success).toBe(false);
  });
});
