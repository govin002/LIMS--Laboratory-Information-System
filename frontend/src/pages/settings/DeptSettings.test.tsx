import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeptSettings from './DeptSettings';

// Mock the API module
vi.mock('../../lib/api-settings', () => ({
  deptApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

import { deptApi } from '../../lib/api-settings';
const mockedDeptApi = vi.mocked(deptApi);

const mockDepartments = [
  { id: '1', name: 'Hematology', code: 'HEM', description: 'Study of blood', isActive: true, sortOrder: 0 },
  { id: '2', name: 'Microbiology', code: 'MIC', description: 'Study of microbes', isActive: false, sortOrder: 0 },
];

beforeEach(() => {
  vi.clearAllMocks();
});

// Mock matchMedia for MUI
beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe('DeptSettings', () => {
  it('renders loading state initially', () => {
    mockedDeptApi.list.mockResolvedValue({ data: [] });
    render(<DeptSettings />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('renders departments list after loading', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: mockDepartments });
    render(<DeptSettings />);

    await waitFor(() => {
      expect(screen.getByText('Hematology')).toBeInTheDocument();
    });

    expect(screen.getByText('Microbiology')).toBeInTheDocument();
    expect(screen.getByText('HEM')).toBeInTheDocument();
    expect(screen.getByText('MIC')).toBeInTheDocument();
  });

  it('shows empty state when no departments', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: [] });
    render(<DeptSettings />);

    await waitFor(() => {
      expect(screen.getByText('No departments found')).toBeInTheDocument();
    });
  });

  it('shows active/inactive chips correctly', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: mockDepartments });
    render(<DeptSettings />);

    await waitFor(() => {
      expect(screen.getByText('Active')).toBeInTheDocument();
      expect(screen.getByText('Inactive')).toBeInTheDocument();
    });
  });

  it('opens dialog on Add Department button click', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: mockDepartments });
    const user = userEvent.setup();
    render(<DeptSettings />);

    await waitFor(() => {
      expect(screen.getByText('Hematology')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /add department/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
  });

  it('creates a new department via dialog', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: mockDepartments });
    mockedDeptApi.create.mockResolvedValue({ data: { id: '3', name: 'Radiology', code: 'RAD' } });

    const user = userEvent.setup();
    render(<DeptSettings />);

    // Wait for load
    await waitFor(() => {
      expect(screen.getByText('Hematology')).toBeInTheDocument();
    });

    // Open dialog
    await user.click(screen.getByRole('button', { name: /add department/i }));

    // Fill form — use role queries since MUI labels may not fully associate in jsdom
    const textboxes = screen.getAllByRole('textbox');
    await user.type(textboxes[0], 'Radiology');
    await user.type(textboxes[1], 'RAD');

    // Submit
    await user.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(mockedDeptApi.create).toHaveBeenCalledWith({
        name: 'Radiology',
        code: 'RAD',
        description: '',
      });
    });
  });

  it('opens edit dialog with pre-filled data', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: mockDepartments });
    const user = userEvent.setup();
    render(<DeptSettings />);

    await waitFor(() => {
      expect(screen.getByText('Hematology')).toBeInTheDocument();
    });

    // Buttons: [Add Dept, Edit1, Delete1, Edit2, Delete2]
    const buttons = screen.getAllByRole('button');
    // Click Edit button for first row (index 1)
    await user.click(buttons[1]);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Hematology')).toBeInTheDocument();
      expect(screen.getByDisplayValue('HEM')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Study of blood')).toBeInTheDocument();
    });
  });

  it('updates an existing department', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: mockDepartments });
    mockedDeptApi.update.mockResolvedValue({ data: {} });

    const user = userEvent.setup();
    render(<DeptSettings />);

    await waitFor(() => {
      expect(screen.getByText('Hematology')).toBeInTheDocument();
    });

    // Buttons: [Add Dept, Edit1, Delete1, Edit2, Delete2]
    const buttons = screen.getAllByRole('button');
    // Click Edit button for first row (index 1)
    await user.click(buttons[1]);

    // Modify name
    const nameInput = screen.getByDisplayValue('Hematology');
    await user.clear(nameInput);
    await user.type(nameInput, 'Clinical Hematology');

    // Submit
    await user.click(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockedDeptApi.update).toHaveBeenCalledWith('1', {
        name: 'Clinical Hematology',
        code: 'HEM',
        description: 'Study of blood',
      });
    });
  });

  it('deletes a department after confirmation', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: mockDepartments });
    mockedDeptApi.remove.mockResolvedValue({});
    window.confirm = vi.fn().mockReturnValue(true);

    const user = userEvent.setup();
    render(<DeptSettings />);

    await waitFor(() => {
      expect(screen.getByText('Hematology')).toBeInTheDocument();
    });

    // Buttons: [Add Dept, Edit1, Delete1, Edit2, Delete2]
    const buttons = screen.getAllByRole('button');
    // Click Delete button for first row (index 2)
    await user.click(buttons[2]);

    await waitFor(() => {
      expect(mockedDeptApi.remove).toHaveBeenCalledWith('1');
    });
  });

  it('does not delete when confirmation is cancelled', async () => {
    mockedDeptApi.list.mockResolvedValue({ data: mockDepartments });
    window.confirm = vi.fn().mockReturnValue(false);

    const user = userEvent.setup();
    render(<DeptSettings />);

    await waitFor(() => {
      expect(screen.getByText('Hematology')).toBeInTheDocument();
    });

    // Buttons: [Add Dept, Edit1, Delete1, Edit2, Delete2]
    const buttons = screen.getAllByRole('button');
    // Click Delete button for first row (index 2)
    await user.click(buttons[2]);

    // Should not have called remove
    expect(mockedDeptApi.remove).not.toHaveBeenCalled();
  });
});
