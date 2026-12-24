/**
 * @format
 */

import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

// The spike harness imports native-backed modules that do not exist in Jest.
jest.mock('../src/spikes/SpikeApp', () => {
  const { Text } = require('react-native');
  return { SpikeApp: () => <Text>spikes</Text> };
});

jest.mock('../src/app/services', () => ({
  createAppServices: () => new Promise(() => {}),
}));

test('renders the debug spike entry', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});
