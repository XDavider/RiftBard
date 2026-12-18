import 'dotenv/config';
import pool from './db.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runSchema(client) {
  console.log('Verifying database schema and foreign key constraints...');
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await client.query(schemaSql);
  
  try {
    await client.query('ALTER TABLE cards ADD COLUMN IF NOT EXISTS card_code VARCHAR(100);');
    await client.query('ALTER TABLE cards ADD COLUMN IF NOT EXISTS tags TEXT;');
  } catch (e) {
    if (e.code !== '42701') console.error('Error adding columns:', e);
  }

  // Ensure ON UPDATE CASCADE constraints on referencing tables
  try {
    await client.query(`
      ALTER TABLE user_collection DROP CONSTRAINT IF EXISTS user_collection_card_id_fkey,
      ADD CONSTRAINT user_collection_card_id_fkey FOREIGN KEY (card_id) REFERENCES cards(id) ON UPDATE CASCADE ON DELETE CASCADE;
      
      ALTER TABLE deck_cards DROP CONSTRAINT IF EXISTS deck_cards_card_id_fkey,
      ADD CONSTRAINT deck_cards_card_id_fkey FOREIGN KEY (card_id) REFERENCES cards(id) ON UPDATE CASCADE ON DELETE CASCADE;
      
      ALTER TABLE decks DROP CONSTRAINT IF EXISTS decks_legend_id_fkey,
      ADD CONSTRAINT decks_legend_id_fkey FOREIGN KEY (legend_id) REFERENCES cards(id) ON UPDATE CASCADE ON DELETE SET NULL;
      
      ALTER TABLE decks DROP CONSTRAINT IF EXISTS decks_champion_id_fkey,
      ADD CONSTRAINT decks_champion_id_fkey FOREIGN KEY (champion_id) REFERENCES cards(id) ON UPDATE CASCADE ON DELETE SET NULL;
    `);
    console.log('Foreign key CASCADE constraints verified successfully.');
  } catch (e) {
    console.error('Error configuring CASCADE constraints:', e);
  }
}

const CATALOG_CACHE_TTL_MS = 15 * 60 * 1000;
let cachedCatalog = null;

async function fetchRiftHuntCatalog(forceRefresh = false) {
  if (!forceRefresh && cachedCatalog && (Date.now() - cachedCatalog.fetchedAt) < CATALOG_CACHE_TTL_MS) {
    return cachedCatalog.cards;
  }

  console.log('Fetching card catalog from RiftHunt bulk API...');
  const response = await fetch('https://api.rifthunt.com/bulk/cards', {
    headers: {
      'User-Agent': 'RiftBard/1.0 (Collection & Deck Builder)'
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP error from RiftHunt: ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  const allCards = payload.cards || payload.data || (Array.isArray(payload) ? payload : []);
  console.log(`Successfully downloaded ${allCards.length} cards from RiftHunt.`);

  cachedCatalog = { fetchedAt: Date.now(), cards: allCards };
  return allCards;
}

function normalizeRiftHuntCard(card) {
  const riftboundId = card.riftboundId || '';
  const cardCode = riftboundId ? riftboundId.split('-').slice(0, 2).join('-').toUpperCase() : '';
  return {
    id: card.id,
    name: card.name || 'Unknown Name',
    set_name: card.setName || card.set || 'Promo',
    card_type: card.type || 'Card',
    energy_cost: card.energy !== null && card.energy !== undefined ? Number(card.energy) : 0,
    element: (card.domains && card.domains.length > 0) ? card.domains.join(',') : 'Neutral',
    rarity: card.rarity || 'Common',
    ability_text: card.text || '',
    image_url: card.imgUrl || '',
    card_code: cardCode,
    tags: (card.tags && Array.isArray(card.tags)) ? card.tags.join(',') : ''
  };
}

const TRACKED_FIELDS = [
  'name',
  'set_name',
  'card_type',
  'energy_cost',
  'element',
  'rarity',
  'ability_text',
  'image_url',
  'card_code',
  'tags'
];

function computeCardDiff(dbRow, normalized) {
  const diffs = [];
  for (const field of TRACKED_FIELDS) {
    const oldVal = field === 'energy_cost' ? Number(dbRow[field] ?? 0) : String(dbRow[field] ?? '');
    const newVal = field === 'energy_cost' ? Number(normalized[field] ?? 0) : String(normalized[field] ?? '');
    if (oldVal !== newVal) {
      diffs.push({ field, oldValue: oldVal, newValue: newVal });
    }
  }
  return diffs;
}

async function migrateLegacyCardIds(client, targetCards, allRemoteCards = targetCards) {
  const allRemoteIdSet = new Set(allRemoteCards.map(c => c.id));
  const rhByCode = new Map();
  for (const c of targetCards) {
    if (c.riftboundId) {
      const code = c.riftboundId.split('-').slice(0, 2).join('-').toUpperCase();
      if (!rhByCode.has(code)) {
        rhByCode.set(code, c);
      }
    }
  }

  const existingCards = (await client.query('SELECT id, card_code FROM cards')).rows;
  const existingIdSet = new Set(existingCards.map(c => c.id));
  let migratedCount = 0;

  for (const dbCard of existingCards) {
    if (!dbCard.card_code) continue;
    // Never overwrite or migrate a card whose ID still exists in the remote catalog
    if (allRemoteIdSet.has(dbCard.id)) continue;

    const rhCard = rhByCode.get(dbCard.card_code.toUpperCase());
    if (rhCard && rhCard.id !== dbCard.id) {
      const oldId = dbCard.id;
      const newId = rhCard.id;

      if (existingIdSet.has(newId)) {
        const ucOld = await client.query('SELECT * FROM user_collection WHERE card_id = $1', [oldId]);
        if (ucOld.rows.length > 0) {
          const oldRow = ucOld.rows[0];
          const ucNew = await client.query('SELECT * FROM user_collection WHERE card_id = $1', [newId]);
          if (ucNew.rows.length > 0) {
            const newRow = ucNew.rows[0];
            await client.query(
              `UPDATE user_collection 
               SET normal_count = GREATEST($1::int, $2::int), foil_count = GREATEST($3::int, $4::int), updated_at = CURRENT_TIMESTAMP 
               WHERE card_id = $5`,
              [oldRow.normal_count || 0, newRow.normal_count || 0, oldRow.foil_count || 0, newRow.foil_count || 0, newId]
            );
            await client.query('DELETE FROM user_collection WHERE card_id = $1', [oldId]);
          } else {
            await client.query('UPDATE user_collection SET card_id = $1 WHERE card_id = $2', [newId, oldId]);
          }
        }

        await client.query('UPDATE deck_cards SET card_id = $1 WHERE card_id = $2', [newId, oldId]);
        await client.query('UPDATE decks SET legend_id = $1 WHERE legend_id = $2', [newId, oldId]);
        await client.query('UPDATE decks SET champion_id = $1 WHERE champion_id = $2', [newId, oldId]);
        await client.query('DELETE FROM cards WHERE id = $1', [oldId]);
      } else {
        await client.query('UPDATE cards SET id = $1 WHERE id = $2', [newId, oldId]);
        existingIdSet.delete(oldId);
        existingIdSet.add(newId);
      }
      migratedCount++;
    }
  }
  return migratedCount;
}

async function batchUpsertCards(client, cardsToUpsert) {
  const BATCH_SIZE = 100;
  for (let i = 0; i < cardsToUpsert.length; i += BATCH_SIZE) {
    const batch = cardsToUpsert.slice(i, i + BATCH_SIZE);
    const values = [];
    const valueClauses = [];
    let paramIndex = 1;

    for (const rawCard of batch) {
      const c = normalizeRiftHuntCard(rawCard);
      valueClauses.push(`($${paramIndex}, $${paramIndex+1}, $${paramIndex+2}, $${paramIndex+3}, $${paramIndex+4}, $${paramIndex+5}, $${paramIndex+6}, $${paramIndex+7}, $${paramIndex+8}, $${paramIndex+9}, $${paramIndex+10})`);
      values.push(c.id, c.name, c.set_name, c.card_type, c.energy_cost, c.element, c.rarity, c.ability_text, c.image_url, c.card_code, c.tags);
      paramIndex += 11;
    }

    const batchQuery = `
      INSERT INTO cards (id, name, set_name, card_type, energy_cost, element, rarity, ability_text, image_url, card_code, tags)
      VALUES ${valueClauses.join(', ')}
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        set_name = EXCLUDED.set_name,
        card_type = EXCLUDED.card_type,
        energy_cost = EXCLUDED.energy_cost,
        element = EXCLUDED.element,
        rarity = EXCLUDED.rarity,
        ability_text = EXCLUDED.ability_text,
        image_url = EXCLUDED.image_url,
        card_code = EXCLUDED.card_code,
        tags = EXCLUDED.tags;
    `;
    await client.query(batchQuery, values);
  }
}

export async function previewSyncCards() {
  const client = await pool.connect();
  try {
    const allCards = await fetchRiftHuntCatalog(true);
    const dbResult = await client.query(
      'SELECT id, name, set_name, card_type, energy_cost, element, rarity, ability_text, image_url, card_code, tags FROM cards'
    );
    const dbCards = dbResult.rows;

    const protectedResult = await client.query(`
      SELECT card_id AS id FROM user_collection WHERE normal_count > 0 OR foil_count > 0
      UNION
      SELECT card_id AS id FROM deck_cards
      UNION
      SELECT legend_id AS id FROM decks WHERE legend_id IS NOT NULL
      UNION
      SELECT champion_id AS id FROM decks WHERE champion_id IS NOT NULL
    `);
    const protectedIds = new Set(protectedResult.rows.map(r => r.id));

    const dbById = new Map();
    const dbByCode = new Map();
    for (const row of dbCards) {
      dbById.set(row.id, row);
      if (row.card_code) {
        const code = row.card_code.toUpperCase();
        if (!dbByCode.has(code)) dbByCode.set(code, []);
        dbByCode.get(code).push(row);
      }
    }

    const newCards = [];
    const updatedCards = [];
    let unchangedCount = 0;
    const matchedDbIds = new Set();
    const remoteIds = new Set(allCards.map(c => c.id));

    for (const raw of allCards) {
      const norm = normalizeRiftHuntCard(raw);

      let dbRow = dbById.get(norm.id);
      let legacyId = null;

      if (!dbRow && norm.card_code) {
        const candidates = dbByCode.get(norm.card_code) || [];
        const legacyMatch = candidates.find(
          row => row.id !== norm.id && !remoteIds.has(row.id) && !matchedDbIds.has(row.id)
        );
        if (legacyMatch) {
          dbRow = legacyMatch;
          legacyId = legacyMatch.id;
        }
      }

      if (!dbRow) {
        newCards.push({
          id: norm.id,
          name: norm.name,
          set_name: norm.set_name,
          card_type: norm.card_type,
          rarity: norm.rarity,
          card_code: norm.card_code,
          image_url: norm.image_url
        });
      } else {
        matchedDbIds.add(dbRow.id);
        const diffs = computeCardDiff(dbRow, norm);
        if (legacyId) {
          diffs.unshift({ field: 'id', oldValue: legacyId, newValue: norm.id });
        }
        if (diffs.length > 0) {
          updatedCards.push({
            id: norm.id,
            legacyId,
            name: norm.name,
            set_name: norm.set_name,
            card_type: norm.card_type,
            rarity: norm.rarity,
            card_code: norm.card_code,
            image_url: norm.image_url,
            diffs
          });
        } else {
          unchangedCount++;
        }
      }
    }

    const obsoleteCards = [];
    for (const row of dbCards) {
      if (
        !remoteIds.has(row.id) &&
        !matchedDbIds.has(row.id) &&
        !String(row.id).startsWith('custom-') &&
        !protectedIds.has(row.id)
      ) {
        obsoleteCards.push({
          id: row.id,
          name: row.name,
          set_name: row.set_name,
          card_type: row.card_type,
          rarity: row.rarity,
          card_code: row.card_code,
          image_url: row.image_url
        });
      }
    }

    return {
      totalRemote: allCards.length,
      totalLocal: dbCards.length,
      unchangedCount,
      newCards,
      updatedCards,
      obsoleteCards
    };
  } finally {
    client.release();
  }
}

export async function applySyncChanges({ upsertIds = [], deleteIds = [] } = {}) {
  const client = await pool.connect();
  try {
    const allCards = await fetchRiftHuntCatalog(false);
    const upsertIdSet = new Set(upsertIds);
    const selectedCards = allCards.filter(c => upsertIdSet.has(c.id));

    await client.query('BEGIN');

    let upsertedCount = 0;
    if (selectedCards.length > 0) {
      await migrateLegacyCardIds(client, selectedCards, allCards);
      await batchUpsertCards(client, selectedCards);
      upsertedCount = selectedCards.length;
    }

    let deletedCount = 0;
    if (deleteIds.length > 0) {
      const deleteResult = await client.query(`
        DELETE FROM cards 
        WHERE id = ANY($1::text[])
          AND id NOT LIKE 'custom-%'
          AND id NOT IN (SELECT card_id FROM user_collection WHERE normal_count > 0 OR foil_count > 0)
          AND id NOT IN (SELECT card_id FROM deck_cards)
          AND id NOT IN (SELECT legend_id FROM decks WHERE legend_id IS NOT NULL)
          AND id NOT IN (SELECT champion_id FROM decks WHERE champion_id IS NOT NULL)
      `, [deleteIds]);
      deletedCount = deleteResult.rowCount;
    }

    await client.query('COMMIT');
    return { success: true, upsertedCount, deletedCount };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error applying selective sync:', error);
    throw error;
  } finally {
    client.release();
  }
}

export async function syncCards(isStandalone = false) {
  const client = await pool.connect();
  try {
    if (isStandalone) {
      await runSchema(client);
    }

    const allCards = await fetchRiftHuntCatalog(true);

    await client.query('BEGIN');

    console.log('Checking for legacy ID differences to protect user collection and decks...');
    const migratedCount = await migrateLegacyCardIds(client, allCards);
    if (migratedCount > 0) {
      console.log(`Successfully migrated ${migratedCount} card references to RiftHunt IDs.`);
    }

    console.log('Upserting cards into the database in optimized batches...');
    const validIds = allCards.map(c => c.id);
    await batchUpsertCards(client, allCards);
    console.log(`Upserted ${validIds.length} cards successfully.`);

    // Step 3: Safe cleanup of truly obsolete cards (excluding any card with collection counts or used in decks)
    if (validIds.length > 0) {
      const deleteResult = await client.query(`
        DELETE FROM cards 
        WHERE id != ALL($1::text[])
          AND id NOT LIKE 'custom-%'
          AND id NOT IN (SELECT card_id FROM user_collection WHERE normal_count > 0 OR foil_count > 0)
          AND id NOT IN (SELECT card_id FROM deck_cards)
          AND id NOT IN (SELECT legend_id FROM decks WHERE legend_id IS NOT NULL)
          AND id NOT IN (SELECT champion_id FROM decks WHERE champion_id IS NOT NULL)
      `, [validIds]);
      console.log(`Deleted ${deleteResult.rowCount} obsolete cards without affecting user collections or decks.`);
    }

    await client.query('COMMIT');
    console.log(`Database seeded and synchronized with RiftHunt successfully! (${validIds.length} cards)`);
    return { success: true, count: validIds.length };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error during seeding:', error);
    throw error;
  } finally {
    client.release();
    if (isStandalone) {
      await pool.end();
    }
  }
}

// Execute automatically if invoked directly via CLI (e.g. node seed.js or npm run seed)
const isMainModule = process.argv[1] && (
  process.argv[1] === fileURLToPath(import.meta.url) ||
  process.argv[1].endsWith('seed.js')
);

if (isMainModule) {
  syncCards(true)
    .then((res) => {
      console.log(`Sync completed successfully. Total cards: ${res.count}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed process failed:', err);
      process.exit(1);
    });
}
