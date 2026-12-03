import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('Workbench mount check', () => {
  it('renders GitVisuals header, 4 pipeline zones, terminal, and explainer', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'GitVisuals' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Working directory' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Staging area' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Local repository' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Remote repository' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Simulated Git shell' })).toBeInTheDocument();
  });
});
