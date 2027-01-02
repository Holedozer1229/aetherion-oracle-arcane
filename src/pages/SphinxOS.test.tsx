import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SphinxOS from './SphinxOS';

vi.mock('@/components/PageHead', () => ({ PageHead: () => null }));
afterEach(cleanup);
const open = () => render(<MemoryRouter><SphinxOS /></MemoryRouter>);

describe('SphinxOS controls', () => {
  it('resets phase, jump input and invalid-input feedback together', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Back one' }));
    expect(screen.getByLabelText('Current phase')).toHaveTextContent('255');
    fireEvent.change(screen.getByLabelText('Signed jump'), { target: { value: '1.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply exact jump' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset experiment' }));
    expect(screen.getByLabelText('Current phase')).toHaveTextContent(/^0$/);
    expect(screen.getByLabelText('Signed jump')).toHaveValue('0');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('retains the completed observer transition until the state is edited', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Observer forward' }));
    expect(screen.getByText('Last forward transition: state 0 → 8')).toBeInTheDocument();
    expect(screen.getByText(/In that completed step, action started at 0/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Observer bit 1' }));
    expect(screen.queryByText('Last forward transition: state 0 → 8')).not.toBeInTheDocument();
  });
});