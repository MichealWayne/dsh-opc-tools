import { expect, it } from 'vitest';
import config from '../vite.client.config';

it('replaces process.env.NODE_ENV in the browser client bundle', () => {
  expect(config.define?.['process.env.NODE_ENV']).toBe(JSON.stringify('production'));
});
