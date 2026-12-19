import type { BerthPref, Gender, MobilityFlag } from '@/types/yatra';

export interface ParsedImportGroup {
  groupKey: string;
  title: string;
  headName: string;
  headPhone: string;
  villageCity: string;
  preferredNotes: string;
  members: Array<{
    fullName: string;
    age: number;
    gender: Gender;
    phone?: string;
    isHead: boolean;
    mobilityFlag: MobilityFlag;
    berthPref: BerthPref;
  }>;
}

export interface CsvImportPreview {
  groups: ParsedImportGroup[];
  totalPilgrims: number;
  seniorCount: number;
  skippedRows: number;
  errors: string[];
}

export const SAMPLE_CSV_CONTENT = [
  'GroupCode,GroupTitle,GroupHead,HeadPhone,City,PilgrimName,Age,Gender,Mobility,BerthPref,IsHead,Notes',
  'GRP-101,Mehta Parivar,Harish Mehta,9820011223,Surat,Harish Mehta,50,M,none,lower,true,Parents need front lower seats',
  'GRP-101,Mehta Parivar,Harish Mehta,9820011223,Surat,Shantaben Mehta,76,F,wheelchair,front_lower,false,',
  'GRP-101,Mehta Parivar,Harish Mehta,9820011223,Surat,Kantilal Mehta,79,M,walking_difficulty,front_lower,false,',
  'GRP-101,Mehta Parivar,Harish Mehta,9820011223,Surat,Riya Mehta,24,F,none,upper,false,',
  'GRP-102,Nair Seva Group,Geeta Nair,9820044556,Thane,Geeta Nair,46,F,none,auto,true,Ground floor room near temple',
  'GRP-102,Nair Seva Group,Geeta Nair,9820044556,Thane,Mohan Nair,71,M,medical,front_lower,false,',
  'GRP-102,Nair Seva Group,Geeta Nair,9820044556,Thane,Siddharth Nair,21,M,none,upper,false,',
].join('\n');

/**
 * RFC-4180 compliant CSV parser (handles quoted fields, commas, CRLF/LF).
 * Fast enough for 10,000+ rows in the browser.
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseGender(val: string): Gender {
  const v = val.trim().toLowerCase();
  if (v.startsWith('f') || v === 'woman' || v === 'female') return 'F';
  if (v.startsWith('o')) return 'O';
  return 'M';
}

function parseMobility(val: string): MobilityFlag {
  const v = val.trim().toLowerCase();
  if (v.includes('wheel')) return 'wheelchair';
  if (v.includes('med') || v.includes('heart') || v.includes('oxy')) return 'medical';
  if (v.includes('walk') || v.includes('knee') || v.includes('stick') || v.includes('cane')) {
    return 'walking_difficulty';
  }
  return 'none';
}

function parseBerthPref(val: string, age: number, mobility: MobilityFlag): BerthPref {
  const v = val.trim().toLowerCase();
  if (v.includes('front')) return 'front_lower';
  if (v.includes('lower') || v === 'l') return 'lower';
  if (v.includes('upper') || v === 'u') return 'upper';
  if (mobility !== 'none' || age >= 70) return 'front_lower';
  if (age >= 60) return 'lower';
  return 'auto';
}

export function parsePilgrimImportCsv(csvText: string): CsvImportPreview {
  const rows = parseCsvRows(csvText.replace(/^\uFEFF/, ''));
  if (rows.length < 2) {
    return {
      groups: [],
      totalPilgrims: 0,
      seniorCount: 0,
      skippedRows: 0,
      errors: ['CSV file must contain a header row and at least one pilgrim row.'],
    };
  }

  const headers = rows[0].map(normalizeHeader);
  const col = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const idxCode = col(['groupcode', 'code', 'grpcode', 'groupid']);
  const idxTitle = col(['grouptitle', 'title', 'groupname', 'parivar', 'mandal']);
  const idxHead = col(['grouphead', 'headname', 'leader', 'head', 'familyhead']);
  const idxPhone = col(['headphone', 'phone', 'mobile', 'headmobile', 'contact']);
  const idxCity = col(['city', 'village', 'villagecity', 'town']);
  const idxName = col(['pilgrimname', 'name', 'fullname', 'membername']);
  const idxAge = col(['age', 'years']);
  const idxGender = col(['gender', 'sex']);
  const idxMobility = col(['mobility', 'mobilityflag', 'medical', 'specialneed', 'care']);
  const idxBerth = col(['berthpref', 'berth', 'seatpref', 'preference']);
  const idxIsHead = col(['ishead', 'headflag']);
  const idxNotes = col(['notes', 'remarks', 'preferrednotes']);

  const errors: string[] = [];
  if (idxName === -1) {
    errors.push('Missing required column: "PilgrimName" (or "Name").');
  }
  if (idxHead === -1 && idxPhone === -1) {
    errors.push('Missing required column: "GroupHead" or "HeadPhone".');
  }
  if (errors.length > 0) {
    return { groups: [], totalPilgrims: 0, seniorCount: 0, skippedRows: rows.length - 1, errors };
  }

  const groupMap = new Map<string, ParsedImportGroup>();
  let totalPilgrims = 0;
  let seniorCount = 0;
  let skippedRows = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const fullName = r[idxName]?.trim() || '';
    if (!fullName) {
      skippedRows++;
      continue;
    }

    const headName = (idxHead >= 0 ? r[idxHead]?.trim() : '') || fullName;
    const headPhone = (idxPhone >= 0 ? r[idxPhone]?.trim() : '') || '0000000000';
    const rawCode = idxCode >= 0 ? r[idxCode]?.trim() : '';
    const title = (idxTitle >= 0 ? r[idxTitle]?.trim() : '') || `${headName} Group`;
    const villageCity = idxCity >= 0 ? r[idxCity]?.trim() || '' : '';
    const notes = idxNotes >= 0 ? r[idxNotes]?.trim() || '' : '';

    const groupKey = rawCode || `${headName.toLowerCase()}|${headPhone}`;
    let group = groupMap.get(groupKey);
    if (!group) {
      group = {
        groupKey,
        title,
        headName,
        headPhone,
        villageCity,
        preferredNotes: notes,
        members: [],
      };
      groupMap.set(groupKey, group);
    } else if (!group.preferredNotes && notes) {
      group.preferredNotes = notes;
    }

    const ageRaw = idxAge >= 0 ? Number(r[idxAge]) : 35;
    const age = Number.isFinite(ageRaw) ? Math.max(0, Math.min(120, Math.round(ageRaw))) : 35;
    const gender = idxGender >= 0 ? parseGender(r[idxGender] || 'M') : 'M';
    const mobilityFlag = idxMobility >= 0 ? parseMobility(r[idxMobility] || '') : 'none';
    const berthPref = parseBerthPref(
      idxBerth >= 0 ? r[idxBerth] || '' : '',
      age,
      mobilityFlag
    );
    const isHeadRaw = idxIsHead >= 0 ? (r[idxIsHead] || '').toLowerCase() : '';
    const isHead =
      isHeadRaw === 'true' ||
      isHeadRaw === 'yes' ||
      isHeadRaw === '1' ||
      fullName.toLowerCase() === headName.toLowerCase();

    group.members.push({
      fullName,
      age,
      gender,
      phone: isHead ? headPhone : undefined,
      isHead,
      mobilityFlag,
      berthPref,
    });
    totalPilgrims++;
    if (age >= 60 || mobilityFlag !== 'none') seniorCount++;
  }

  return {
    groups: Array.from(groupMap.values()),
    totalPilgrims,
    seniorCount,
    skippedRows,
    errors,
  };
}
