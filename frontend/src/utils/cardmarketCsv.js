const TRUE_VALUES = new Set(['y', 'yes', 'true', '1', 'si', 'sí']);

function isTruthyFlag(val) {
  return TRUE_VALUES.has(String(val ?? '').trim().toLowerCase());
}

function cleanCardmarketCell(raw) {
  let val = String(raw ?? '').trim();
  const formulaMatch = val.match(/^="(.*)"$/s);
  if (formulaMatch) {
    val = formulaMatch[1].trim();
  }
  return val;
}

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  let semicolons = 0;
  let commas = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ';') semicolons++;
      else if (ch === ',') commas++;
    }
  }
  return semicolons >= commas ? ';' : ',';
}

function parseCsvMatrix(text, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cleanCardmarketCell(field));
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(cleanCardmarketCell(field));
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(cleanCardmarketCell(field));
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(cleanCardmarketCell(field));
    if (row.some(cell => cell !== '')) rows.push(row);
  }

  return rows;
}

function normalizeName(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function stripVariantSuffix(name) {
  return String(name ?? '')
    .replace(/\s*\((?:v\.\s*\d+|version\s*\d+|alternate art|alt art|showcase|foil|promo|full art|borderless)\)\s*$/i, '')
    .trim();
}

function normalizeNoPunct(name) {
  return normalizeName(name)
    .replace(/[,–—-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isAlwaysFoilCard(card) {
  if (!card) return false;
  const r = (card.rarity || '').toLowerCase();
  const t = (card.card_type || '').toLowerCase();
  return (
    r === 'rare' ||
    r === 'epic' ||
    r === 'legendary' ||
    r === 'legend' ||
    r === 'showcase' ||
    r === 'promo' ||
    t === 'legend'
  );
}

function buildCardIndexes(allCards) {
  const byCode = new Map();
  const byName = new Map();
  const byNameNoPunct = new Map();

  for (const card of allCards) {
    if (card.card_code) {
      byCode.set(card.card_code.toUpperCase(), card);
    }
    const n = normalizeName(card.name);
    if (n) {
      if (!byName.has(n)) byName.set(n, []);
      byName.get(n).push(card);
    }
    const np = normalizeNoPunct(card.name);
    if (np) {
      if (!byNameNoPunct.has(np)) byNameNoPunct.set(np, []);
      byNameNoPunct.get(np).push(card);
    }
  }

  return { byCode, byName, byNameNoPunct };
}

function pickBestCandidate(candidates, expansion, setCode, rarity) {
  if (!candidates || candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  const expLower = normalizeName(expansion);
  const codeUpper = String(setCode || '').trim().toUpperCase();
  const rarityLower = normalizeName(rarity);

  let best = candidates[0];
  let bestScore = -1;

  for (const card of candidates) {
    let score = 0;
    const cardSetLower = normalizeName(card.set_name);
    const cardPrefix = (card.card_code || '').split('-')[0].toUpperCase();
    const cardRarityLower = normalizeName(card.rarity);

    if (expLower && cardSetLower && (cardSetLower === expLower || cardSetLower.includes(expLower) || expLower.includes(cardSetLower))) {
      score += 4;
    }
    if (codeUpper && cardPrefix && cardPrefix === codeUpper) {
      score += 4;
    }
    if (rarityLower && cardRarityLower && cardRarityLower === rarityLower) {
      score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      best = card;
    }
  }

  return best;
}

function findMatchingCard(row, indexes) {
  const setCode = (row.setCode || row.expansionCode || '').trim().toUpperCase();
  const collectorNum = (row.collectorNumber || '').trim().toUpperCase();

  if (setCode && collectorNum) {
    const directCandidates = [
      `${setCode}-${collectorNum}`,
      `${setCode}-${collectorNum.padStart(3, '0')}`,
      collectorNum
    ];
    for (const code of directCandidates) {
      const hit = indexes.byCode.get(code);
      if (hit) return hit;
    }
  }

  const rawName = row.name;
  if (!rawName) return null;

  const strippedName = stripVariantSuffix(rawName);
  const nameCandidates = [
    indexes.byName.get(normalizeName(rawName)),
    strippedName !== rawName ? indexes.byName.get(normalizeName(strippedName)) : null,
    indexes.byNameNoPunct.get(normalizeNoPunct(rawName)),
    strippedName !== rawName ? indexes.byNameNoPunct.get(normalizeNoPunct(strippedName)) : null
  ];

  for (const list of nameCandidates) {
    if (list && list.length > 0) {
      return pickBestCandidate(list, row.expansion, setCode, row.rarity);
    }
  }

  return null;
}

/**
 * Parse a Cardmarket Stock Exporter CSV (by lupzn) and match/aggregate against allCards.
 * Discards irrelevant Cardmarket columns (ArticleID, Price, Comments, URLs, etc.) in the browser.
 */
export function parseAndMatchCardmarketCsv(csvText, allCards = []) {
  const cleanText = String(csvText ?? '').replace(/^\uFEFF/, '');
  if (!cleanText.trim()) {
    throw new Error('El archivo CSV está vacío.');
  }

  const delimiter = detectDelimiter(cleanText);
  const matrix = parseCsvMatrix(cleanText, delimiter);
  if (matrix.length < 2) {
    throw new Error('El CSV no contiene filas de cartas.');
  }

  const headers = matrix[0].map(h => h.trim().toLowerCase());
  const colIdx = {
    name: headers.indexOf('name'),
    expansion: headers.indexOf('expansion'),
    expansionCode: headers.indexOf('expansioncode'),
    setCode: headers.indexOf('setcode'),
    collectorNumber: headers.indexOf('collectornumber'),
    rarity: headers.indexOf('rarity'),
    foil: headers.indexOf('foil'),
    amount: headers.indexOf('amount'),
    delete: headers.indexOf('delete')
  };

  if (colIdx.name === -1 || colIdx.amount === -1) {
    throw new Error('Formato CSV no reconocido. Asegúrate de usar un CSV exportado de Cardmarket (columnas Name y Amount).');
  }

  const indexes = buildCardIndexes(allCards);
  const aggregated = new Map();
  const unmatched = [];

  let totalRows = 0;
  let skippedRows = 0;

  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    totalRows++;

    if (colIdx.delete !== -1 && isTruthyFlag(cells[colIdx.delete])) {
      skippedRows++;
      continue;
    }

    const amount = parseInt(cells[colIdx.amount], 10);
    if (!Number.isFinite(amount) || amount <= 0) {
      skippedRows++;
      continue;
    }

    const row = {
      name: cells[colIdx.name] || '',
      expansion: colIdx.expansion !== -1 ? (cells[colIdx.expansion] || '') : '',
      expansionCode: colIdx.expansionCode !== -1 ? (cells[colIdx.expansionCode] || '') : '',
      setCode: colIdx.setCode !== -1 ? (cells[colIdx.setCode] || '') : '',
      collectorNumber: colIdx.collectorNumber !== -1 ? (cells[colIdx.collectorNumber] || '') : '',
      rarity: colIdx.rarity !== -1 ? (cells[colIdx.rarity] || '') : '',
      foil: colIdx.foil !== -1 && isTruthyFlag(cells[colIdx.foil])
    };

    const card = findMatchingCard(row, indexes);
    if (!card) {
      unmatched.push({
        line: i + 1,
        name: row.name,
        expansion: row.expansion || row.setCode || '',
        amount
      });
      continue;
    }

    const alwaysFoil = isAlwaysFoilCard(card);
    const addNormal = !alwaysFoil && !row.foil ? amount : 0;
    const addFoil = alwaysFoil || row.foil ? amount : 0;

    const existing = aggregated.get(card.id);
    if (existing) {
      existing.normal_count += addNormal;
      existing.foil_count += addFoil;
      existing.sale_total += amount;
    } else {
      aggregated.set(card.id, {
        card_id: card.id,
        card,
        normal_count: addNormal,
        foil_count: addFoil,
        sale_total: amount
      });
    }
  }

  const items = Array.from(aggregated.values());
  let totalCopies = 0;
  let totalNormal = 0;
  let totalFoil = 0;
  for (const item of items) {
    totalCopies += item.normal_count + item.foil_count;
    totalNormal += item.normal_count;
    totalFoil += item.foil_count;
  }

  return {
    items,
    unmatched,
    stats: {
      totalRows,
      skippedRows,
      matchedUniqueCards: items.length,
      totalCopies,
      totalNormal,
      totalFoil,
      unmatchedCount: unmatched.length
    }
  };
}
