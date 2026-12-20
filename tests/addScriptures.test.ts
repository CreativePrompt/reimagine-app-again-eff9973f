import { beforeAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';

const requests: string[][] = [];
mock.module('@/integrations/supabase/client', () => ({ supabase: { functions: {
  invoke: async (_name: string, { body }: { body: { passage: string } }) => {
    const references = body.passage.split('; ');
    requests.push(references);
    return { data: { passages: references.map(reference => `${reference}\n\n[1] ESV first verse. [2] ESV second verse.`) }, error: null };
  },
} } }));
const { addScripturesToNoteHtml } = await import('../src/lib/convertToEsv');
beforeAll(() => {
  const window = new Window();
  Object.assign(globalThis, { window, DOMParser: window.DOMParser });
});
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

test('adds numbered ESV passages without changing outline points or nested numbering', async () => {
  const html = '<h2>III. Serve the Lord</h2><ol><li class="ql-indent-1">God looks at our hearts — I Samuel 16:7<ol><li>Continue faithfully — Acts 16:25</li></ol></li><li>Paul had his thorn — II Corinthians 12:7–10</li></ol>';
  const result = await addScripturesToNoteHtml(html);
  const document = parse(result.html);
  expect(result.replaced).toBe(3);
  expect(document.querySelector('h2')?.textContent).toBe('III. Serve the Lord');
  expect(document.querySelectorAll('li').length).toBe(3);
  expect(document.querySelectorAll('ol').length).toBe(2);
  expect(document.querySelector('li')?.className).toBe('ql-indent-1');
  expect(document.querySelector('li')?.textContent).toContain('God looks at our hearts — I Samuel 16:7');
  expect(result.html).toContain('[1] ESV first verse. [2] ESV second verse.');
  expect(requests.flat()).toContain('2 Corinthians 12:7-10');
});

test('repeating Add Scriptures does not duplicate passages in lists or paragraphs', async () => {
  const first = await addScripturesToNoteHtml('<ol><li>Trust — John 3:16; Acts 16:25</li></ol><p>Continue — James 2:1–9</p>');
  expect(first.replaced).toBe(3);
  const second = await addScripturesToNoteHtml(first.html);
  expect(second.replaced).toBe(0);
  expect(second.html).toBe(first.html);
});

test('preserves existing numbered and quoted Scripture rather than replacing it', async () => {
  const html = '<p>John 3:16 (KJV) “[16] For God so loved the world.”</p><h3>Psalm 23:1</h3><p>[1] The LORD is my shepherd.</p>';
  const result = await addScripturesToNoteHtml(html);
  expect(result.replaced).toBe(0);
  expect(result.html).toBe(html);
});

test('adds below headings without making Scripture into a new outline heading', async () => {
  const result = await addScripturesToNoteHtml('<h3>Hope — Romans 8:28</h3><p>Keep this teaching point.</p>');
  const document = parse(result.html);
  expect(document.querySelectorAll('h3').length).toBe(1);
  expect(document.querySelector('h3')?.nextElementSibling?.tagName).toBe('P');
  expect(document.querySelector('h3')?.nextElementSibling?.textContent).toContain('Romans 8:28 (ESV) — [1]');
  expect(document.body.lastElementChild?.textContent).toBe('Keep this teaching point.');
});

test('does not duplicate numbered quotations before their citations', async () => {
  const html = '<p>“[16] For God so loved the world.”</p><p>— John 3:16 (ESV)</p><p>“[25] Paul and Silas prayed.” — Acts 16:25 (ESV)</p><p>Keep teaching — James 2:1</p>';
  const result = await addScripturesToNoteHtml(html);
  expect(result.replaced).toBe(1);
  expect(result.html.match(/John 3:16/g)?.length).toBe(1);
  expect(result.html.match(/Acts 16:25/g)?.length).toBe(1);
  expect(result.html).toContain('James 2:1 (ESV) — [1]');
});

test('batches no more than twenty references per ESV request', async () => {
  requests.length = 0;
  const result = await addScripturesToNoteHtml(Array.from({ length: 21 }, (_, i) => `<p>John 3:${i + 1}</p>`).join(''));
  expect(result.replaced).toBe(21);
  expect(requests.map(batch => batch.length)).toEqual([20, 1]);
});