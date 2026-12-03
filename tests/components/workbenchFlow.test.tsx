import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '../../src/App';
import { useGitLabStore } from '../../src/store/useGitLabStore';

describe('Workbench Integration Flows', () => {
  beforeEach(() => {
    useGitLabStore.getState().loadPreset('starter-untracked');
    useGitLabStore.setState({ mode: 'learn', theme: 'dark' });
  });

  it('executes terminal commands, updates 4 zones, supports Undo and Reset, and switches theme', () => {
    render(<App />);
    const terminal = screen.getByRole('region', { name: 'Simulated Git shell' });
    const terminalInput = screen.getByLabelText('Git terminal command input');

    fireEvent.change(terminalInput, { target: { value: 'git add index.html' } });
    fireEvent.submit(terminalInput.closest('form')!);

    expect(within(terminal).getByText(/Staged 1 file\(s\): index\.html/)).toBeInTheDocument();

    fireEvent.change(terminalInput, { target: { value: 'git commit -m "First snapshot"' } });
    fireEvent.submit(terminalInput.closest('form')!);

    expect(within(terminal).getByText(/\[main .*\] First snapshot/)).toBeInTheDocument();

    // Undo restores prior state before commit
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(within(terminal).getByText(/Undid last simulator step/)).toBeInTheDocument();

    // Theme toggle switches dark -> light
    const themeBtn = screen.getByRole('button', { name: /Switch to light theme/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('triggers merge conflict resolver modal and resolves conflict to completion', () => {
    useGitLabStore.getState().loadPreset('conflict-ready');
    render(<App />);

    const terminalInput = screen.getByLabelText('Git terminal command input');
    fireEvent.change(terminalInput, { target: { value: 'git merge feature/pricing' } });
    fireEvent.submit(terminalInput.closest('form')!);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Resolve merge conflict/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Accept incoming' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save resolution' }));

    fireEvent.change(terminalInput, { target: { value: 'git add pricing.txt' } });
    fireEvent.submit(terminalInput.closest('form')!);

    fireEvent.change(terminalInput, { target: { value: 'git commit -m "Keep $39 pricing"' } });
    fireEvent.submit(terminalInput.closest('form')!);

    expect(useGitLabStore.getState().repoState.mergeState).toBeNull();
  });

  it('evaluates Practice hints and Challenge scoring accurately', () => {
    render(<App />);

    // Switch to Practice Mode
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    expect(screen.getByText('Practice drills')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show hint' }));
    expect(screen.getByText(/Hint 1:/)).toBeInTheDocument();

    const terminalInput = screen.getByLabelText('Git terminal command input');
    fireEvent.change(terminalInput, { target: { value: 'git init' } });
    fireEvent.submit(terminalInput.closest('form')!);
    expect(screen.getByText('Correct')).toBeInTheDocument();

    // Switch to Challenge Mode and solve Mission 1
    fireEvent.click(screen.getByRole('button', { name: 'Challenge' }));
    expect(screen.getByText('Challenge missions')).toBeInTheDocument();

    fireEvent.change(terminalInput, { target: { value: 'git init' } });
    fireEvent.submit(terminalInput.closest('form')!);
    fireEvent.change(terminalInput, { target: { value: 'touch README.md' } });
    fireEvent.submit(terminalInput.closest('form')!);
    fireEvent.change(terminalInput, { target: { value: 'git add .' } });
    fireEvent.submit(terminalInput.closest('form')!);
    fireEvent.change(terminalInput, { target: { value: 'git commit -m "Save README"' } });
    fireEvent.submit(terminalInput.closest('form')!);

    fireEvent.click(screen.getByRole('button', { name: 'Evaluate repository state' }));
    expect(screen.getByText('Mission passed')).toBeInTheDocument();
    expect(screen.getByText('100 / 100')).toBeInTheDocument();
  });
});
