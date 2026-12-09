export const PluginManager = {
  init: jest.fn(),
  registerConfigButton: jest.fn(),
  registerConfigButtonListener: jest.fn(() => ({remove: jest.fn()})),
  // The view's reload on every start (#737) listens for the host's lifecycle messages.
  registerPluginLifeListener: jest.fn(() => ({remove: jest.fn()})),
  registerButton: jest.fn(),
  showPluginView: jest.fn(),
};
