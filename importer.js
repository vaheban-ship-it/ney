(function (global) {
  'use strict';

  const PDF_WORKER_LOCAL_PATH = 'vendor/pdf.worker.min.js';

  function readUint16LE(bytes, offset) {
    return bytes[offset] | (bytes[offset + 1] << 8);
  }

  function readUint32LE(bytes, offset) {
    return (
      bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)
    );
  }

  async function inflateRawBytes(compressedBytes) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('NO_DECOMPRESS_STREAM');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedBytes);
    writer.close();
    const ab = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(ab);
  }

  async function extractDocumentXmlFromDocx(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const decoder = new TextDecoder('utf-8');

    let eocdOffset = -1;
    const minScan = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minScan; i--) {
      if (
        bytes[i] === 0x50 &&
        bytes[i + 1] === 0x4b &&
        bytes[i + 2] === 0x05 &&
        bytes[i + 3] === 0x06
      ) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      throw new Error('INVALID_ZIP');
    }

    const totalEntries = readUint16LE(bytes, eocdOffset + 10);
    let cdOffset = readUint32LE(bytes, eocdOffset + 16) >>> 0;

    for (let entryIdx = 0; entryIdx < totalEntries; entryIdx++) {
      if (
        bytes[cdOffset] !== 0x50 ||
        bytes[cdOffset + 1] !== 0x4b ||
        bytes[cdOffset + 2] !== 0x01 ||
        bytes[cdOffset + 3] !== 0x02
      ) {
        break;
      }

      const compressionMethod = readUint16LE(bytes, cdOffset + 10);
      const compressedSize = readUint32LE(bytes, cdOffset + 20) >>> 0;
      const nameLen = readUint16LE(bytes, cdOffset + 28);
      const extraLen = readUint16LE(bytes, cdOffset + 30);
      const commentLen = readUint16LE(bytes, cdOffset + 32);
      const localHeaderOffset = readUint32LE(bytes, cdOffset + 42) >>> 0;

      const fileName = decoder.decode(bytes.slice(cdOffset + 46, cdOffset + 46 + nameLen));

      if (fileName === 'word/document.xml') {
        const lhNameLen = readUint16LE(bytes, localHeaderOffset + 26);
        const lhExtraLen = readUint16LE(bytes, localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
        const rawSlice = bytes.slice(dataStart, dataStart + compressedSize);

        let xmlBytes;
        if (compressionMethod === 0) {
          xmlBytes = rawSlice;
        } else if (compressionMethod === 8) {
          xmlBytes = await inflateRawBytes(rawSlice);
        } else {
          throw new Error('UNSUPPORTED_COMPRESSION');
        }
        return decoder.decode(xmlBytes);
      }

      cdOffset += 46 + nameLen + extraLen + commentLen;
    }

    throw new Error('NO_DOCUMENT_XML');
  }

  function parseTextFromDocumentXml(xmlString) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'application/xml');
    const paragraphs = Array.from(doc.getElementsByTagNameNS('*', 'p'));

    if (!paragraphs.length) {
      const allTexts = Array.from(doc.getElementsByTagNameNS('*', 't')).map(n => n.textContent || '');
      return normalizePoemText(allTexts.join(''));
    }

    const lines = paragraphs.map(p => {
      let line = '';
      const walker = doc.createTreeWalker(p, NodeFilter.SHOW_ELEMENT);
      let node = walker.currentNode;
      while (node) {
        const localName = node.localName;
        if (localName === 't' || localName === 'delText') {
          line += node.textContent || '';
        } else if (localName === 'tab') {
          line += ' ';
        } else if (localName === 'br' || localName === 'cr') {
          line += '\n';
        }
        node = walker.nextNode();
      }
      return line.replace(/[ \t]+/g, ' ').trim();
    });

    return normalizePoemText(lines.join('\n'));
  }

  const SKIP_RTF_DESTINATIONS = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'fldinst',
    'header',
    'footer',
    'headerl',
    'headerr',
    'footerl',
    'footerr',
    'footnote',
    'xmlnstbl',
    'rsidtbl',
    'mmathPr',
    'themedata',
    'colorschememapping',
    'latentstyles',
    'datastore'
  ]);

  function decodeWindows1256Byte(byteVal) {
    const cp1256Map = {
      0x80: '\u20AC', 0x81: '\u067E', 0x82: '\u201A', 0x83: '\u0192',
      0x84: '\u201E', 0x85: '\u2026', 0x86: '\u2020', 0x87: '\u2021',
      0x88: '\u02C6', 0x89: '\u2030', 0x8A: '\u0679', 0x8B: '\u2039',
      0x8C: '\u0152', 0x8D: '\u0686', 0x8E: '\u0698', 0x8F: '\u0688',
      0x90: '\u06AF', 0x91: '\u2018', 0x92: '\u2019', 0x93: '\u201C',
      0x94: '\u201D', 0x95: '\u2022', 0x96: '\u2013', 0x97: '\u2014',
      0x98: '\u06A9', 0x99: '\u2122', 0x9A: '\u0691', 0x9B: '\u203A',
      0x9C: '\u0153', 0x9D: '\u200C', 0x9E: '\u200D', 0x9F: '\u06BA',
      0xA0: '\u00A0', 0xA1: '\u060C', 0xA2: '\u00A2', 0xA3: '\u00A3',
      0xA4: '\u00A4', 0xA5: '\u00A5', 0xA6: '\u00A6', 0xA7: '\u00A7',
      0xA8: '\u00A8', 0xA9: '\u00A9', 0xAA: '\u06BE', 0xAB: '\u00AB',
      0xAC: '\u00AC', 0xAD: '\u00AD', 0xAE: '\u00AE', 0xAF: '\u00AF',
      0xB0: '\u00B0', 0xB1: '\u00B1', 0xB2: '\u00B2', 0xB3: '\u00B3',
      0xB4: '\u00B4', 0xB5: '\u00B5', 0xB6: '\u00B6', 0xB7: '\u00B7',
      0xB8: '\u00B8', 0xB9: '\u00B9', 0xBA: '\u061B', 0xBB: '\u00BB',
      0xBC: '\u00BC', 0xBD: '\u00BD', 0xBE: '\u00BE', 0xBF: '\u061F',
      0xC0: '\u06C1', 0xC1: '\u0621', 0xC2: '\u0622', 0xC3: '\u0623',
      0xC4: '\u0624', 0xC5: '\u0625', 0xC6: '\u0626', 0xC7: '\u0627',
      0xC8: '\u0628', 0xC9: '\u0629', 0xCA: '\u062A', 0xCB: '\u062B',
      0xCC: '\u062C', 0xCD: '\u062D', 0xCE: '\u062E', 0xCF: '\u062F',
      0xD0: '\u0630', 0xD1: '\u0631', 0xD2: '\u0632', 0xD3: '\u0633',
      0xD4: '\u0634', 0xD5: '\u0635', 0xD6: '\u0636', 0xD7: '\u00D7',
      0xD8: '\u0637', 0xD9: '\u0638', 0xDA: '\u0639', 0xDB: '\u063A',
      0xDC: '\u0640', 0xDD: '\u0641', 0xDE: '\u0642', 0xDF: '\u0643',
      0xE0: '\u00E0', 0xE1: '\u0644', 0xE2: '\u00E2', 0xE3: '\u0645',
      0xE4: '\u0646', 0xE5: '\u0647', 0xE6: '\u0648', 0xE7: '\u00E7',
      0xE8: '\u00E8', 0xE9: '\u00E9', 0xEA: '\u00EA', 0xEB: '\u00EB',
      0xEC: '\u0649', 0xED: '\u064A', 0xEE: '\u00EE', 0xEF: '\u00EF',
      0xF0: '\u064B', 0xF1: '\u064C', 0xF2: '\u064D', 0xF3: '\u064E',
      0xF4: '\u064F', 0xF5: '\u0650', 0xF6: '\u0651', 0xF7: '\u00F7',
      0xF8: '\u0652', 0xF9: '\u06F9', 0xFA: '\u06FA', 0xFB: '\u06FB',
      0xFC: '\u06FC', 0xFD: '\u200E', 0xFE: '\u200F', 0xFF: '\u06D2'
    };
    if (byteVal < 0x80) return String.fromCharCode(byteVal);
    return cp1256Map[byteVal] || String.fromCharCode(byteVal);
  }

  function extractTextFromRtf(rtfContent) {
    const src = String(rtfContent || '');
    if (!src.trim()) return '';

    const stack = [];
    let current = {
      skip: false,
      ucSkipCount: 1,
      pendingSkipChars: 0
    };
    let out = '';
    let i = 0;
    const len = src.length;

    while (i < len) {
      const ch = src[i];

      if (ch === '{') {
        stack.push({
          skip: current.skip,
          ucSkipCount: current.ucSkipCount,
          pendingSkipChars: 0
        });
        current = {
          skip: current.skip,
          ucSkipCount: current.ucSkipCount,
          pendingSkipChars: 0
        };
        i++;
        continue;
      }

      if (ch === '}') {
        if (stack.length > 0) {
          current = stack.pop();
        }
        i++;
        continue;
      }

      if (ch === '\\') {
        i++;
        if (i >= len) break;
        const nextCh = src[i];

        if (nextCh === '\\' || nextCh === '{' || nextCh === '}') {
          if (!current.skip) {
            if (current.pendingSkipChars > 0) {
              current.pendingSkipChars--;
            } else {
              out += nextCh;
            }
          }
          i++;
          continue;
        }

        if (nextCh === '\r' || nextCh === '\n') {
          if (!current.skip && current.pendingSkipChars <= 0) {
            out += '\n';
          }
          i++;
          continue;
        }

        if (nextCh === '\'') {
          const hex = src.slice(i + 1, i + 3);
          if (/^[0-9a-fA-F]{2}$/.test(hex)) {
            const byteVal = parseInt(hex, 16);
            if (!current.skip) {
              if (current.pendingSkipChars > 0) {
                current.pendingSkipChars--;
              } else {
                out += decodeWindows1256Byte(byteVal);
              }
            }
            i += 3;
            continue;
          }
        }

        if (nextCh === '*') {
          current.skip = true;
          i++;
          continue;
        }

        let word = '';
        while (i < len && /[a-zA-Z]/.test(src[i])) {
          word += src[i];
          i++;
        }

        let sign = 1;
        if (i < len && src[i] === '-') {
          sign = -1;
          i++;
        }
        let numStr = '';
        while (i < len && /[0-9]/.test(src[i])) {
          numStr += src[i];
          i++;
        }
        if (i < len && src[i] === ' ') {
          i++;
        }

        const hasNum = numStr.length > 0;
        const numVal = hasNum ? sign * parseInt(numStr, 10) : null;

        if (word && SKIP_RTF_DESTINATIONS.has(word)) {
          current.skip = true;
          continue;
        }

        if (current.skip) continue;

        if (word === 'uc' && hasNum) {
          current.ucSkipCount = Math.max(0, numVal);
        } else if (word === 'u' && hasNum) {
          let codePoint = numVal;
          if (codePoint < 0) codePoint += 65536;
          if (codePoint >= 0 && codePoint <= 0x10FFFF) {
            out += String.fromCodePoint(codePoint);
          }
          current.pendingSkipChars = current.ucSkipCount;
        } else if (word === 'par' || word === 'line') {
          out += '\n';
        } else if (word === 'tab') {
          out += ' ';
        } else if (word === 'emdash') {
          out += '—';
        } else if (word === 'endash') {
          out += '–';
        } else if (word === 'lquote' || word === 'lsquo') {
          out += '‘';
        } else if (word === 'rquote' || word === 'rsquo') {
          out += '’';
        } else if (word === 'ldblquote' || word === 'ldflags') {
          out += '“';
        } else if (word === 'rdblquote') {
          out += '”';
        } else if (word === 'bullet') {
          out += '•';
        } else if (word === 'zwnj') {
          out += '\u200C';
        }
        continue;
      }

      if (ch === '\r' || ch === '\n') {
        i++;
        continue;
      }

      if (!current.skip) {
        if (current.pendingSkipChars > 0) {
          current.pendingSkipChars--;
        } else {
          out += ch;
        }
      }
      i++;
    }

    return normalizePoemText(out);
  }

  function looksLikeCorruptedPdfText(text) {
    const clean = String(text || '').replace(/\s+/g, '');
    if (!clean) return true;

    const weirdMarks = (clean.match(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g) || []).length;
    const persianAzLetters = (clean.match(/[\u0621-\u064A\u067E\u0686\u0698\u06AF\u06A9\u06CC]/g) || []).length;
    const total = clean.length;

    if (total >= 20 && weirdMarks / total > 0.22 && persianAzLetters > 0) {
      return true;
    }

    const replacementChars = (clean.match(/\uFFFD/g) || []).length;
    if (total >= 15 && replacementChars / total > 0.15) {
      return true;
    }

    return false;
  }

  function buildLinesFromPdfTextContent(textContent) {
    const items = (textContent && textContent.items) || [];
    if (!items.length) return '';

    const lines = [];
    let currentLine = '';
    let lastY = null;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item || typeof item.str !== 'string') continue;

      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      const yChanged = lastY !== null && y !== null && Math.abs(y - lastY) > 4.5;

      if (yChanged) {
        lines.push(currentLine);
        currentLine = '';
      }

      if (currentLine && item.str && !currentLine.endsWith(' ') && !item.str.startsWith(' ')) {
        currentLine += ' ';
      }
      currentLine += item.str;

      if (item.hasEOL) {
        lines.push(currentLine);
        currentLine = '';
        lastY = null;
      } else if (y !== null) {
        lastY = y;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }

    return lines.join('\n');
  }

  async function extractTextFromPdfBuffer(arrayBuffer) {
    const pdfjs = global.pdfjsLib;
    if (!pdfjs || typeof pdfjs.getDocument !== 'function') {
      throw new Error('NO_PDFJS_LIB');
    }

    if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_LOCAL_PATH;
    }

    let pdfDoc;
    try {
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      pdfDoc = await loadingTask.promise;
    } catch (workerErr) {
      const fallbackTask = pdfjs.getDocument({
        data: arrayBuffer,
        disableWorker: true
      });
      pdfDoc = await fallbackTask.promise;
    }

    const pageTexts = [];
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent({
        normalizeWhitespace: true,
        disableCombineTextItems: false
      });
      const pageLines = buildLinesFromPdfTextContent(textContent);
      if (pageLines.trim()) {
        pageTexts.push(pageLines);
      }
    }

    const combined = normalizePoemText(pageTexts.join('\n\n'));
    if (!combined) {
      throw new Error('EMPTY_OR_SCANNED_PDF');
    }
    if (looksLikeCorruptedPdfText(combined)) {
      throw new Error('CORRUPTED_PDF_ENCODING');
    }
    return combined;
  }

  function readPdfFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const buffer = e.target && e.target.result;
          const text = await extractTextFromPdfBuffer(buffer);
          resolve(text);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('READ_PDF_FAILED'));
      reader.readAsArrayBuffer(file);
    });
  }

  function normalizePoemText(rawText) {
    return String(rawText || '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u00a0/g, ' ')
      .split('\n')
      .map(line => line.trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function suggestTitleFromFileName(fileName) {
    return String(fileName || '')
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim();
  }

  function readPlainTextFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        resolve(normalizePoemText(String((e.target && e.target.result) || '')));
      };
      reader.onerror = () => reject(new Error('READ_TEXT_FAILED'));
      reader.readAsText(file, 'UTF-8');
    });
  }

  function readRtfFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const raw = String((e.target && e.target.result) || '');
          resolve(extractTextFromRtf(raw));
        } catch (err) {
          reject(new Error('READ_RTF_FAILED'));
        }
      };
      reader.onerror = () => reject(new Error('READ_RTF_FAILED'));
      reader.readAsText(file, 'UTF-8');
    });
  }

  function readDocxFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const buffer = e.target && e.target.result;
          const xmlStr = await extractDocumentXmlFromDocx(buffer);
          const text = parseTextFromDocumentXml(xmlStr);
          resolve(text);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('READ_DOCX_FAILED'));
      reader.readAsArrayBuffer(file);
    });
  }

  function getErrorMessage(err) {
    if (err && err.message === 'NO_DECOMPRESS_STREAM') {
      return 'مرورگر شما امکان باز کردن مستقیم فایل DOCX را ندارد؛ لطفاً فایل را در ورد یا گوگل داکس با فرمت TXT (UTF-8) ذخیره کنید.';
    }
    if (err && err.message === 'NO_PDFJS_LIB') {
      return 'کتابخانه محلی PDF.js یافت نشد. لطفاً فایل‌های pdf.min.js و pdf.worker.min.js را در پوشه vendor قرار دهید.';
    }
    if (err && err.message === 'EMPTY_OR_SCANNED_PDF') {
      return 'متن قابل استخراجی در این فایل PDF پیدا نشد (احتمالاً فایل اسکن‌شده یا تصویری است).';
    }
    if (err && err.message === 'CORRUPTED_PDF_ENCODING') {
      return 'فونت این فایل PDF کدگذاری استاندارد ندارد و حروف آن ناخوانا استخراج می‌شود. متن را از نمایشگر PDF کپی کنید یا فایل را به صورت DOCX یا TXT ذخیره و وارد کنید.';
    }
    return 'خطا در خواندن فایل. لطفاً مطمئن شوید فایل سالم و با فرمت TXT، MD، RTF، DOCX یا PDF متنی استاندارد است.';
  }

  async function importPoemFile(file, options = {}) {
    if (!file) return;
    const lowerName = String(file.name || '').toLowerCase();
    const isDocx = lowerName.endsWith('.docx');
    const isRtf = lowerName.endsWith('.rtf');
    const isPdf = lowerName.endsWith('.pdf');

    try {
      let text;
      if (isDocx) {
        text = await readDocxFile(file);
      } else if (isRtf) {
        text = await readRtfFile(file);
      } else if (isPdf) {
        text = await readPdfFile(file);
      } else {
        text = await readPlainTextFile(file);
      }

      if (!text) {
        if (typeof options.onEmpty === 'function') {
          options.onEmpty('متنی در فایل انتخاب‌شده پیدا نشد.');
        }
        return;
      }

      if (typeof options.onSuccess === 'function') {
        options.onSuccess({
          fileName: file.name,
          suggestedTitle: suggestTitleFromFileName(file.name),
          text
        });
      }
    } catch (err) {
      if (typeof options.onError === 'function') {
        options.onError(getErrorMessage(err), err);
      }
    }
  }

  global.PoemFileImporter = {
    importPoemFile,
    extractTextFromRtf,
    extractTextFromPdfBuffer,
    looksLikeCorruptedPdfText,
    normalizePoemText,
    suggestTitleFromFileName
  };
})(window);
