import { pickedImageToDataUri } from '../../../src/ui/screens/pickImageTypes';

describe('pickedImageToDataUri', () => {
  it('uses the reported MIME type in the data URI', () => {
    const uri = pickedImageToDataUri({ base64: 'AAAA', type: 'image/png' });
    expect(uri).toBe('data:image/png;base64,AAAA');
  });

  it('defaults to image/jpeg when no MIME type is provided', () => {
    expect(pickedImageToDataUri({ base64: 'BB' })).toBe('data:image/jpeg;base64,BB');
  });
});
