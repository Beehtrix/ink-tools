/** The Manta's pixel ratio and window, so the ui-kit tokens convert millimetres as on the device (brief 8.4). */
import fs from 'fs';
import path from 'path';
import {Dimensions, Image, PixelRatio} from 'react-native';
import {WINDOW} from './html';

jest.spyOn(PixelRatio, 'get').mockReturnValue(1.875);
// The window the renders lay out in, so a view sized by the window, such as ui-kit's CodeBlock
// (#405), is sized as on the tablet.
const window = {width: WINDOW.width, height: WINDOW.height, scale: 1.875, fontScale: 1};
jest.spyOn(Dimensions, 'get').mockReturnValue(window);
// A bundled picture, such as Image Editing's option pictures (#672): Jest's asset transform gives
// `{testUri}`, a path from React Native's jest folder, which the page cannot load; the renders
// show the file itself, inlined, as the device shows the bundled asset.
const resolve = Image.resolveAssetSource;
const JEST_FOLDER = path.dirname(require.resolve('react-native/jest/assetFileTransformer'));
jest.spyOn(Image, 'resolveAssetSource').mockImplementation(source => {
  const testUri = (source as {testUri?: string} | null)?.testUri;
  if (typeof testUri !== 'string' || !testUri.endsWith('.png')) {
    return resolve(source);
  }
  const bytes = fs.readFileSync(path.resolve(JEST_FOLDER, testUri)).toString('base64');
  return {uri: `data:image/png;base64,${bytes}`, width: 0, height: 0, scale: 1};
});
