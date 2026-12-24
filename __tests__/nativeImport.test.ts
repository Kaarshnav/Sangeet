import { NativeModules } from 'react-native';
import { StorageFull } from '../src/domain/errors';
import { NativeImportStorage } from '../src/adapters/files/NativeImport';

describe('NativeImportStorage', () => {
  const module = {
    copyIn: jest.fn(),
    moveInto: jest.fn().mockResolvedValue(undefined),
    removeFile: jest.fn().mockResolvedValue(undefined),
    release: jest.fn().mockResolvedValue(undefined),
    startAccess: jest.fn().mockResolvedValue(undefined),
    stopAccess: jest.fn().mockResolvedValue(undefined),
  };
  beforeEach(() => {
    NativeModules.IncomingFiles = module;
  });

  it('maps the native StorageFull code to the typed error (E02-REQ-41)', async () => {
    module.copyIn.mockRejectedValueOnce({ code: 'StorageFull' });
    await expect(
      new NativeImportStorage().copyIn('x', 't'),
    ).rejects.toBeInstanceOf(StorageFull);
  });

  it('passes other copy errors through', async () => {
    const boom = { code: 'ImportFailed' };
    module.copyIn.mockRejectedValueOnce(boom);
    await expect(new NativeImportStorage().copyIn('x', 't')).rejects.toBe(boom);
  });

  it('forwards move, remove and access calls', async () => {
    const s = new NativeImportStorage();
    await s.moveInto('t', 'a.mp3', true);
    await s.remove('t');
    await s.startAccess('x');
    await s.stopAccess('x');
    expect(module.moveInto).toHaveBeenCalledWith('t', 'a.mp3', true);
    expect(module.removeFile).toHaveBeenCalledWith('t');
    expect(module.startAccess).toHaveBeenCalledWith('x');
    expect(module.stopAccess).toHaveBeenCalledWith('x');
  });
});
