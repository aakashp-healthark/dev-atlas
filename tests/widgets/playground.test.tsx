import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PlaygroundDataSchema } from '../../src/content/schema';
import { CorsPlayground } from '../../src/widgets/CorsPlayground';

const data = PlaygroundDataSchema.parse({
  model: 'cors',
  presets: [
    { label: 'Plain', scenario: {} },
    {
      label: 'Reflected',
      note: 'The attacker reads the data.',
      scenario: {
        request: { pageOrigin: 'https://evil.example', credentials: 'include' },
        server: { allowOrigin: 'reflect', allowCredentials: true },
      },
    },
  ],
});

if (data.model !== 'cors') throw new Error('expected a CORS playground');

const result = () => screen.getByRole('region', { name: 'Result' });

describe('CorsPlayground', () => {
  it('runs the first preset', () => {
    render(<CorsPlayground data={data} />);
    expect(screen.getByRole('button', { name: 'Plain', pressed: true })).toBeDefined();
    expect(within(result()).getByText(/fetch\(\) rejects with TypeError/)).toBeDefined();
  });

  it('loads a preset, then reruns when a setting changes', async () => {
    const user = userEvent.setup();
    render(<CorsPlayground data={data} />);

    await user.click(screen.getByRole('button', { name: 'Reflected' }));
    expect(screen.getByText('The attacker reads the data.')).toBeDefined();
    expect(within(result()).getByText('The page reads the 200 response.')).toBeDefined();

    await user.selectOptions(screen.getByLabelText(/Access-Control-Allow-Origin/), 'allowlist');
    expect(screen.getByRole('button', { name: 'Reflected', pressed: false })).toBeDefined();
    // The allowlist does not contain the attacker's origin, so no Allow-Origin header is sent.
    expect(within(result()).getByText(/no Access-Control-Allow-Origin header/)).toBeDefined();
  });

  it('explains why a preflight is needed, and shows the HTTP exchanges', async () => {
    const user = userEvent.setup();
    render(<CorsPlayground data={data} />);

    await user.selectOptions(screen.getByLabelText('method'), 'PUT');
    expect(within(result()).getByText(/PUT is not a CORS-safelisted method/)).toBeDefined();
    expect(screen.getByText('Preflight:', { exact: false })).toBeDefined();
  });
});
