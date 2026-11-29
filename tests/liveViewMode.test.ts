import { describe, expect, test } from 'bun:test';
import { countSentences, resolveLiveViewMode } from '../src/lib/liveViewMode';

describe('Smart presentation sentence rule', () => {
  test('one sentence uses a sermon slide', () => {
    expect(resolveLiveViewMode('smart', 'God is faithful to His people.')).toBe('slide');
  });

  test('a short fragment without punctuation uses a sermon slide', () => {
    expect(resolveLiveViewMode('smart', 'God is faithful')).toBe('slide');
  });

  test('exactly two sentences use a sermon slide', () => {
    expect(resolveLiveViewMode('smart', 'Trust the Lord. He will guide you.')).toBe('slide');
  });

  test('more than two sentences use Document View', () => {
    expect(resolveLiveViewMode('smart', 'Trust the Lord. He will guide you. His wisdom never fails.')).toBe('document');
  });

  test('questions and exclamations count as sentence endings', () => {
    expect(countSentences('Who is like the Lord? No one! His mercy endures forever.')).toBe(3);
  });

  test('Scripture abbreviations and verse markers do not create extra sentences', () => {
    const text = 'Ps. 23:1 (ESV): “[1] The LORD is my shepherd; I shall not want.”';
    expect(countSentences(text)).toBe(1);
  });
});

describe('Smart presentation multi-verse Scripture rule', () => {
  test('a multi-verse reference uses Document View even with one sentence', () => {
    const text = 'John 3:16-17 (ESV): “For God so loved the world that he gave his only Son.”';
    expect(resolveLiveViewMode('smart', text)).toBe('document');
  });

  test('multiple numbered verses use Document View even without a reference range', () => {
    const text = 'Psalm 23 (ESV): “[1] The LORD is my shepherd. [2] He makes me lie down.”';
    expect(resolveLiveViewMode('smart', text)).toBe('document');
  });

  test('a cross-chapter range uses Document View', () => {
    const text = 'John 3:16-4:1 (ESV): “For God so loved the world.”';
    expect(resolveLiveViewMode('smart', text)).toBe('document');
  });

  test('one verse with two sentences still uses a sermon slide', () => {
    const text = 'Psalm 23:1 (ESV): “The LORD is my shepherd. I shall not want.”';
    expect(resolveLiveViewMode('smart', text)).toBe('slide');
  });

  test('manual Sermon Slide mode is not overridden by multiple verses', () => {
    const text = 'John 3:16-17 (ESV): “[16] For God so loved the world. [17] God sent his Son.”';
    expect(resolveLiveViewMode('slide', text)).toBe('slide');
  });
});

describe('Manual presentation modes stay unchanged', () => {
  test('Sermon Slide remains active for a long selection', () => {
    expect(resolveLiveViewMode('slide', 'One. Two. Three.')).toBe('slide');
  });

  test('Document View remains active for a short selection', () => {
    expect(resolveLiveViewMode('document', 'One sentence.')).toBe('document');
  });
});
