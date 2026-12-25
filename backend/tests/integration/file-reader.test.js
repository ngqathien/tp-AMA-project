import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { readFileText } from '../../src/adapters/files/file-reader.js';

const FIXTURES = join(import.meta.dirname, '../fixtures');
const READER = join(import.meta.dirname, '../../src/adapters/files/file-reader.js');
const sample = (name) => readFileSync(join(FIXTURES, name));
const wordsOf = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu);

function shareOfWordsFound(expected, text) {
  const left = new Map();
  for (const word of wordsOf(text)) left.set(word, (left.get(word) ?? 0) + 1);
  const found = wordsOf(expected).filter((word) => {
    const count = left.get(word) ?? 0;
    left.set(word, count - 1);
    return count > 0;
  });
  return found.length / wordsOf(expected).length;
}

for (const name of ['parental-leave', 'business-travel', 'device-security']) {
  for (const type of ['pdf', 'docx', 'txt', 'md']) {
    test(`reads at least 95% of the words in ${name}.${type}`, async () => {
      const expected = sample(`${name}.txt`).toString();
      const file = { name: `${name}.${type}`, data: sample(`${name}.${type}`) };

      const text = await readFileText(file);

      const share = shareOfWordsFound(expected, text);
      assert.ok(share >= 0.95, `found ${share}`);
    });
  }
}

test('the file type does not depend on capital letters', async () => {
  const file = { name: 'LEAVE.TXT', data: Buffer.from('Twenty days') };

  const text = await readFileText(file);

  assert.equal(text, 'Twenty days');
});

for (const [problem, name, data] of [
  ['a password-protected PDF', 'a.pdf', sample('protected.pdf')],
  ['a PDF with only a picture', 'a.pdf', sample('scanned.pdf')],
  ['a damaged PDF', 'a.pdf', Buffer.from('%PDF-1.7 broken')],
  ['a damaged Word file', 'a.docx', sample('parental-leave.docx').subarray(0, 500)],
  ['a password-protected Word file', 'a.docx', Buffer.from('d0cf11e0a1b11ae1', 'hex')],
  ['an empty file', 'a.txt', Buffer.alloc(0)],
  ['a file with only spaces', 'a.md', Buffer.from(' \n ')],
  ['a text file that is not text', 'a.txt', Buffer.from([0xff, 0xfe, 0x00, 0x80])],
]) {
  test(`${problem} is reported as unreadable`, async () => {
    const file = { name, data };

    await assert.rejects(readFileText(file), { code: 'file_unreadable' });
  });
}

for (const name of ['old.doc', 'sheet.xlsx', 'page.html', 'pdf', 'policy.pdf.exe']) {
  test(`the type of "${name}" is refused`, async () => {
    const file = { name, data: Buffer.from('text') };

    await assert.rejects(readFileText(file), { code: 'file_type' });
  });
}

// Node blocks writing files and using the network for these runs, so either one would fail the test.
for (const [name, expected] of [
  ['parental-leave.pdf', 'read'], ['parental-leave.docx', 'read'], ['parental-leave.txt', 'read'],
  ['protected.pdf', 'file_unreadable'], ['scanned.pdf', 'file_unreadable'],
]) {
  test(`${name} is handled without writing a file or using the network`, async () => {
    const script = `
      import { readFileSync } from 'node:fs';
      import { readFileText } from ${JSON.stringify(READER)};
      const data = readFileSync(${JSON.stringify(join(FIXTURES, name))});
      console.log(await readFileText({ name: ${JSON.stringify(name)}, data }).then(() => 'read', (error) => error.code));`;

    const { stdout } = await promisify(execFile)(process.execPath, ['--permission', '--allow-fs-read=*', '--input-type=module', '-e', script]);

    assert.equal(stdout.trim(), expected);
  });
}
