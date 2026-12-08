import { vi } from 'vitest';

// DSH provides this virtual module to browser plugins. Node tests exercise
// registration and Workbench without mounting the native Market controls.
vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({ Menu: undefined }));
