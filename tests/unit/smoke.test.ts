import { newId, UUID_V4_REGEX } from '../../src/domain/ids';

describe('smoke', () => {
  it('adds two numbers', () => {
    const result = 2 + 3;
    expect(result).toBe(5);
  });

  it('subtracts two numbers', () => {
    const result = 10 - 4;
    expect(result).toBe(6);
  });

  it('generates a valid UUID v4', () => {
    const id = newId();
    expect(id).toMatch(UUID_V4_REGEX);
  });
});
