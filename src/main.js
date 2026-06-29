import './style.css';

const STORAGE_KEY = 'epub-chapter-builder:v2';

const app = document.querySelector('#app');

const state = {
  chapters: loadChapters(),
  editingNumber: null,
  fullObjectUrl: null,
  rangeObjectUrl: null,
  rangeMeta: null,
};

app.innerHTML = `
  <main class="page">
    <section class="hero">
      <div class="title-block">
        <div class="eyebrow">EPUB Chapter Builder</div>
        <h1>Paste chapters, keep them in order, export EPUBs instantly.</h1>
        <p class="subtitle">
          Add a chapter number and its content, and the app will sort everything numerically from chapter 1 upward.
          You can export the full book or generate an inclusive chapter range like 3 to 7 in one click.
        </p>
      </div>
      <div class="stat-grid" aria-label="summary stats">
        <div class="stat">
          <strong id="chapterCount">0</strong>
          <span>chapters stored</span>
        </div>
        <div class="stat">
          <strong id="fullReady">No</strong>
          <span>full EPUB ready</span>
        </div>
        <div class="stat">
          <strong id="rangeReady">No</strong>
          <span>range EPUB ready</span>
        </div>
      </div>
    </section>

    <section class="layout">
      <article class="card">
        <div class="card-header">
          <h2 class="card-title">Add chapter content</h2>
          <p class="card-desc">Enter the chapter number, paste the content, then submit. Existing chapter numbers will be replaced.</p>
        </div>
        <div class="card-body">
          <form id="chapterForm">
            <div class="field-grid">
              <div class="field">
                <label for="chapterNumber">Chapter no</label>
                <input id="chapterNumber" name="chapterNumber" type="number" min="1" step="1" placeholder="1" required />
              </div>
              <div class="field">
                <label for="chapterTitle">Optional title</label>
                <input id="chapterTitle" name="chapterTitle" type="text" placeholder="Chapter title (optional)" />
              </div>
            </div>

            <div class="field">
              <label for="chapterContent">Chapter content</label>
              <textarea id="chapterContent" name="chapterContent" placeholder="Paste the chapter content here..." required></textarea>
            </div>

            <div class="button-row">
              <button class="primary" type="submit" id="submitButton">Submit chapter</button>
              <button class="secondary" type="button" id="cancelEdit" hidden>Cancel edit</button>
              <button class="secondary" type="button" id="clearAll">Clear all</button>
            </div>
          </form>

          <div class="info-box" aria-live="polite">
            <p class="status" id="feedback">Add your first chapter to enable EPUB export.</p>
            <div class="button-row">
              <a id="fullDownload" class="download-link is-disabled primary" href="#" download>Download full EPUB</a>
            </div>
          </div>

          <div class="card-header" style="padding-left: 0; padding-right: 0;">
            <h2 class="card-title">Inclusive range export</h2>
            <p class="card-desc">Enter two chapter numbers and the export will include every stored chapter between them, inclusive.</p>
          </div>
          <div class="field-grid">
            <div class="field">
              <label for="rangeStart">Start chapter</label>
              <input id="rangeStart" type="number" min="1" step="1" placeholder="3" />
            </div>
            <div class="field">
              <label for="rangeEnd">End chapter</label>
              <input id="rangeEnd" type="number" min="1" step="1" placeholder="7" />
            </div>
          </div>
          <div class="button-row" style="margin-top: 12px;">
            <button class="secondary" type="button" id="generateRange">Generate range EPUB</button>
            <a id="rangeDownload" class="download-link is-disabled secondary" href="#" download>Download range EPUB</a>
          </div>
          <p class="footnote">If the range is entered in reverse order, it will be normalized automatically.</p>
        </div>
      </article>

      <aside class="card">
        <div class="card-header">
          <h2 class="card-title">Stored chapters</h2>
          <p class="card-desc">The list below stays sorted by chapter number, regardless of entry order.</p>
        </div>
        <div class="card-body preview">
          <div class="preview-card">
            <h4>Generated EPUB</h4>
            <p class="small" id="generationSummary">No EPUB has been created yet.</p>
            <div class="file-name" id="fileName">Waiting for content</div>
          </div>
          <div class="chapters" id="chapterList"></div>
        </div>
      </aside>
    </section>
  </main>
`;

const chapterForm = document.getElementById('chapterForm');
const submitButton = document.getElementById('submitButton');
const cancelEditButton = document.getElementById('cancelEdit');
const chapterNumberInput = document.getElementById('chapterNumber');
const chapterTitleInput = document.getElementById('chapterTitle');
const chapterContentInput = document.getElementById('chapterContent');
const clearAllButton = document.getElementById('clearAll');
const generateRangeButton = document.getElementById('generateRange');
const fullDownloadLink = document.getElementById('fullDownload');
const rangeDownloadLink = document.getElementById('rangeDownload');
const chapterList = document.getElementById('chapterList');
const feedback = document.getElementById('feedback');
const generationSummary = document.getElementById('generationSummary');
const fileName = document.getElementById('fileName');
const chapterCount = document.getElementById('chapterCount');
const fullReady = document.getElementById('fullReady');
const rangeReady = document.getElementById('rangeReady');
const rangeStart = document.getElementById('rangeStart');
const rangeEnd = document.getElementById('rangeEnd');

chapterForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const number = Number(chapterNumberInput.value);
  const title = chapterTitleInput.value.trim();
  const content = chapterContentInput.value.trim();

  if (!Number.isInteger(number) || number < 1) {
    setFeedback('Enter a valid chapter number greater than 0.', true);
    return;
  }

  if (!content) {
    setFeedback('Paste some chapter content before submitting.', true);
    return;
  }

  if (state.editingNumber !== null && state.editingNumber !== number) {
    state.chapters = state.chapters.filter((item) => item.number !== state.editingNumber);
  }

  upsertChapter({
    number,
    title,
    content,
  });

  saveChapters();
  resetEditMode();
  chapterForm.reset();
  chapterNumberInput.focus();
  refreshExports();
  setFeedback(`Chapter ${number} saved and EPUB updated.`);
});

cancelEditButton.addEventListener('click', () => {
  resetEditMode();
  chapterForm.reset();
  chapterNumberInput.focus();
  setFeedback('Edit cancelled.');
});

clearAllButton.addEventListener('click', () => {
  if (!state.chapters.length) {
    setFeedback('There are no chapters to clear.');
    return;
  }

  if (!window.confirm('Clear all stored chapters?')) {
    return;
  }

  state.chapters = [];
  state.editingNumber = null;
  state.rangeMeta = null;
  saveChapters();
  cleanupObjectUrl('fullObjectUrl');
  cleanupObjectUrl('rangeObjectUrl');
  disableDownloadLink(fullDownloadLink, 'Download full EPUB');
  disableDownloadLink(rangeDownloadLink, 'Download range EPUB');
  render();
  setFeedback('All chapters cleared.');
});

generateRangeButton.addEventListener('click', () => {
  const start = Number(rangeStart.value);
  const end = Number(rangeEnd.value);

  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < 1) {
    setFeedback('Enter two valid chapter numbers for the range export.', true);
    return;
  }

  const lower = Math.min(start, end);
  const upper = Math.max(start, end);
  const selected = getChapterRange(lower, upper);

  if (!selected.length) {
    setFeedback(`No stored chapters exist in the range ${lower} to ${upper}.`, true);
    return;
  }

  const epub = createEpubBlob(selected);
  setDownloadLink(rangeDownloadLink, epub, `chapters-${lower}-to-${upper}.epub`, 'rangeObjectUrl');
  state.rangeMeta = { lower, upper, count: selected.length };
  render();
  setFeedback(`Range EPUB ready for chapters ${lower} to ${upper}.`);
});

chapterList.addEventListener('click', (event) => {
  const editButton = event.target.closest('[data-action="edit"]');
  const deleteButton = event.target.closest('[data-action="delete"]');

  if (editButton) {
    const number = Number(editButton.dataset.number);
    startEdit(number);
  }

  if (deleteButton) {
    const number = Number(deleteButton.dataset.number);
    deleteChapter(number);
  }
});

function loadChapters() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((chapter) => ({
        number: Number(chapter.number),
        title: typeof chapter.title === 'string' ? chapter.title : '',
        content: typeof chapter.content === 'string' ? chapter.content : '',
      }))
      .filter((chapter) => Number.isInteger(chapter.number) && chapter.number > 0 && chapter.content.trim())
      .sort((a, b) => a.number - b.number);
  } catch {
    return [];
  }
}

function saveChapters() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.chapters));
}

function upsertChapter(chapter) {
  const existingIndex = state.chapters.findIndex((item) => item.number === chapter.number);
  if (existingIndex >= 0) {
    state.chapters[existingIndex] = chapter;
    return;
  }

  state.chapters.push(chapter);
  state.chapters.sort((a, b) => a.number - b.number);
}

function startEdit(number) {
  const chapter = state.chapters.find((item) => item.number === number);
  if (!chapter) {
    return;
  }

  state.editingNumber = number;
  chapterNumberInput.value = String(chapter.number);
  chapterTitleInput.value = chapter.title;
  chapterContentInput.value = chapter.content;
  submitButton.textContent = 'Update chapter';
  cancelEditButton.hidden = false;
  chapterNumberInput.focus();
  setFeedback(`Editing chapter ${number}.`);
}

function resetEditMode() {
  state.editingNumber = null;
  submitButton.textContent = 'Submit chapter';
  cancelEditButton.hidden = true;
}

function deleteChapter(number) {
  const chapter = state.chapters.find((item) => item.number === number);
  if (!chapter) {
    return;
  }

  if (!window.confirm(`Delete chapter ${number}?`)) {
    return;
  }

  state.chapters = state.chapters.filter((item) => item.number !== number);
  if (state.editingNumber === number) {
    resetEditMode();
    chapterForm.reset();
  }

  state.rangeMeta = null;
  saveChapters();
  refreshExports();
  setFeedback(`Chapter ${number} deleted.`);
}

function refreshExports() {
  const chapters = sortedChapters();

  if (!chapters.length) {
    cleanupObjectUrl('fullObjectUrl');
    cleanupObjectUrl('rangeObjectUrl');
    disableDownloadLink(fullDownloadLink, 'Download full EPUB');
    disableDownloadLink(rangeDownloadLink, 'Download range EPUB');
    state.rangeMeta = null;
    render();
    return;
  }

  state.rangeMeta = null;
  cleanupObjectUrl('rangeObjectUrl');
  const fileNameText = `chapters-1-to-${chapters[chapters.length - 1].number}.epub`;
  const epub = createEpubBlob(chapters);
  setDownloadLink(fullDownloadLink, epub, fileNameText, 'fullObjectUrl');
  disableDownloadLink(rangeDownloadLink, 'Download range EPUB');
  render();
}

function sortedChapters() {
  return [...state.chapters].sort((a, b) => a.number - b.number);
}

function getChapterRange(start, end) {
  return sortedChapters().filter((chapter) => chapter.number >= start && chapter.number <= end);
}

function render() {
  const chapters = sortedChapters();
  chapterCount.textContent = String(chapters.length);
  fullReady.textContent = chapters.length ? 'Yes' : 'No';
  rangeReady.textContent = state.rangeMeta ? 'Yes' : 'No';

  if (chapters.length) {
    generationSummary.textContent = `${chapters.length} chapter${chapters.length === 1 ? '' : 's'} ready for export.`;
  } else {
    generationSummary.textContent = 'No EPUB has been created yet.';
  }

  if (state.rangeMeta) {
    const { lower, upper, count } = state.rangeMeta;
    fileName.textContent = `Range: chapters ${lower} to ${upper} (${count} included)`;
  } else if (chapters.length) {
    fileName.textContent = `Full export: chapters 1 to ${chapters[chapters.length - 1].number}`;
  } else {
    fileName.textContent = 'Waiting for content';
  }

  renderChapterList(chapters);
}

function renderChapterList(chapters) {
  if (!chapters.length) {
    chapterList.innerHTML = '<div class="chapter-item"><header><h3>No chapters yet</h3><span class="badge">Ready</span></header><p>Add a chapter number and paste the content to begin.</p></div>';
    return;
  }

  chapterList.innerHTML = chapters.map((chapter) => {
    const previewText = escapeHtml(chapter.content.slice(0, 420));
    const title = chapter.title ? escapeHtml(chapter.title) : `Chapter ${chapter.number}`;

    return `
      <div class="chapter-item">
        <header>
          <h3>${title}</h3>
          <span class="badge">No. ${chapter.number}</span>
        </header>
        <p>${previewText}${chapter.content.length > 420 ? '…' : ''}</p>
        <div class="chapter-actions">
          <button type="button" class="secondary tiny" data-action="edit" data-number="${chapter.number}">Edit</button>
          <button type="button" class="danger tiny" data-action="delete" data-number="${chapter.number}">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

function disableDownloadLink(link, label) {
  link.classList.add('is-disabled');
  link.removeAttribute('href');
  link.removeAttribute('download');
  link.textContent = label;
}

function cleanupObjectUrl(key) {
  if (state[key]) {
    URL.revokeObjectURL(state[key]);
    state[key] = null;
  }
}

function setDownloadLink(link, blob, downloadName, objectUrlKey) {
  cleanupObjectUrl(objectUrlKey);
  const objectUrl = URL.createObjectURL(blob);
  state[objectUrlKey] = objectUrl;
  link.href = objectUrl;
  link.download = downloadName;
  link.classList.remove('is-disabled');
  link.textContent = `Download ${downloadName}`;
}

function setFeedback(message, isError = false) {
  feedback.textContent = message;
  feedback.style.color = isError ? 'var(--danger)' : 'var(--muted)';
}

function createEpubBlob(chapters) {
  const files = buildEpubFiles(chapters);
  const zipBlob = createZipBlob(files);
  return zipBlob;
}

function buildEpubFiles(chapters) {
  const bookId = (crypto.randomUUID && crypto.randomUUID()) || `book-${Date.now()}`;
  const createdAt = new Date().toISOString();
  const safeChapters = chapters.map((chapter) => ({
    number: chapter.number,
    title: chapter.title || `Chapter ${chapter.number}`,
    content: chapter.content,
    slug: `chapter-${String(chapter.number).padStart(3, '0')}`,
  }));

  const chapterFiles = safeChapters.map((chapter) => ({
    path: `OEBPS/text/${chapter.slug}.xhtml`,
    content: chapterToXhtml(chapter),
  }));

  const navItems = safeChapters.map((chapter) => `<li><a href="text/${chapter.slug}.xhtml">${escapeXml(chapter.title)}</a></li>`).join('');
  const spineItems = safeChapters.map((chapter) => `<itemref idref="${chapter.slug}" />`).join('');
  const manifestItems = safeChapters.map((chapter) => `<item id="${chapter.slug}" href="text/${chapter.slug}.xhtml" media-type="application/xhtml+xml" />`).join('');

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">${bookId}</dc:identifier>
    <dc:title>Chapter Collection</dc:title>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">${createdAt}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />
    ${manifestItems}
  </manifest>
  <spine>
    ${spineItems}
  </spine>
</package>`;

  const nav = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <title>Table of Contents</title>
  <meta charset="utf-8" />
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Table of Contents</h1>
    <ol>
      ${navItems}
    </ol>
  </nav>
</body>
</html>`;

  return [
    { path: 'mimetype', content: 'application/epub+zip', storeOnly: true },
    { path: 'META-INF/container.xml', content: containerXml(), storeOnly: true },
    { path: 'OEBPS/content.opf', content: opf, storeOnly: true },
    { path: 'OEBPS/nav.xhtml', content: nav, storeOnly: true },
    ...chapterFiles.map((file) => ({ ...file, storeOnly: true })),
  ];
}

function chapterToXhtml(chapter) {
  const title = escapeXml(chapter.title || `Chapter ${chapter.number}`);
  const body = textToParagraphs(chapter.content)
    .map((paragraph) => `<p>${escapeXml(paragraph).replace(/\n/g, '<br />')}</p>`)
    .join('\n      ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>${title}</title>
  <meta charset="utf-8" />
</head>
<body>
  <section>
    <h1>${title}</h1>
    ${body}
  </section>
</body>
</html>`;
}

function containerXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`;
}

function textToParagraphs(text) {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/g)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function createZipBlob(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const data = file.content instanceof Uint8Array ? file.content : encoder.encode(String(file.content));
    const nameBytes = encoder.encode(file.path);
    const crc = crc32(data);
    const method = 0;
    const localHeader = createLocalFileHeader(nameBytes, crc, data.length, data.length, method);

    localParts.push(localHeader, nameBytes, data);
    centralParts.push(createCentralDirectoryRecord(nameBytes, crc, data.length, data.length, method, offset));
    offset += localHeader.length + nameBytes.length + data.length;
  }

  const centralDirectory = concatArrays(centralParts);
  const endRecord = createEndRecord(files.length, centralDirectory.length, offset);
  const zipBytes = concatArrays([...localParts, centralDirectory, endRecord]);
  return new Blob([zipBytes], { type: 'application/epub+zip' });
}

function createLocalFileHeader(nameBytes, crc, compressedSize, uncompressedSize, method) {
  const header = new ArrayBuffer(30);
  const view = new DataView(header);
  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, method, true);
  view.setUint16(10, 0, true);
  view.setUint16(12, 0, true);
  view.setUint32(14, crc >>> 0, true);
  view.setUint32(18, compressedSize >>> 0, true);
  view.setUint32(22, uncompressedSize >>> 0, true);
  view.setUint16(26, nameBytes.length, true);
  view.setUint16(28, 0, true);
  return new Uint8Array(header);
}

function createCentralDirectoryRecord(nameBytes, crc, compressedSize, uncompressedSize, method, offset) {
  const header = new ArrayBuffer(46);
  const view = new DataView(header);
  view.setUint32(0, 0x02014b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 20, true);
  view.setUint16(8, 0, true);
  view.setUint16(10, method, true);
  view.setUint16(12, 0, true);
  view.setUint16(14, 0, true);
  view.setUint32(16, crc >>> 0, true);
  view.setUint32(20, compressedSize >>> 0, true);
  view.setUint32(24, uncompressedSize >>> 0, true);
  view.setUint16(28, nameBytes.length, true);
  view.setUint16(30, 0, true);
  view.setUint16(32, 0, true);
  view.setUint16(34, 0, true);
  view.setUint16(36, 0, true);
  view.setUint32(38, 0, true);
  view.setUint32(42, offset >>> 0, true);
  return new Uint8Array(header);
}

function createEndRecord(totalEntries, centralSize, centralOffset) {
  const footer = new ArrayBuffer(22);
  const view = new DataView(footer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(4, 0, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, totalEntries, true);
  view.setUint16(10, totalEntries, true);
  view.setUint32(12, centralSize >>> 0, true);
  view.setUint32(16, centralOffset >>> 0, true);
  view.setUint16(20, 0, true);
  return new Uint8Array(footer);
}

function concatArrays(parts) {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

saveChapters();
refreshExports();
render();

if (!state.chapters.length) {
  disableDownloadLink(fullDownloadLink, 'Download full EPUB');
  disableDownloadLink(rangeDownloadLink, 'Download range EPUB');
}
