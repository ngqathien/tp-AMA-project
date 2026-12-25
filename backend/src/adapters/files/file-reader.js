import { extname } from 'node:path';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import { RuleError } from '../../domain/rule-error.js';

const readPlainText = (data) => {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(data);
  if (text.includes('\0')) throw new Error('Not a text file');
  return text;
};

const READERS = {
  '.pdf': async (data) => (await extractText({ data: new Uint8Array(data), verbosity: 0 }, { mergePages: true })).text,
  '.docx': async (data) => (await mammoth.extractRawText({ buffer: data })).value,
  '.txt': readPlainText,
  '.md': readPlainText,
};

/** Reads a file held in memory. Nothing is written to disk or sent anywhere. */
export async function readFileText({ name, data }) {
  const read = READERS[extname(name).toLowerCase()];
  if (!read) throw new RuleError('file_type', 'This file type is not supported. Choose a PDF, Word (.docx), text (.txt) or Markdown (.md) file.');
  let text;
  try {
    text = (await read(data)).trim();
  } catch {
    throw new RuleError('file_unreadable', 'This file cannot be read. It may be damaged, password-protected or saved in another format. You can type the text instead.');
  }
  if (!text) throw new RuleError('file_unreadable', 'No text was found in this file. It may be a scan or a picture. You can type the text instead.');
  return text;
}
