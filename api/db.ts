import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { OceanParams, Snapshot } from '../shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, '../data');
const paramsFile = path.join(dataDir, 'ocean-params.json');
const snapshotsFile = path.join(dataDir, 'snapshots.json');

interface StoredOceanParams extends OceanParams {
  id: number;
  createdAt: string;
}

interface StoredSnapshot extends Snapshot {
  id: number;
}

let paramsStore: StoredOceanParams[] = [];
let snapshotsStore: StoredSnapshot[] = [];

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function loadData() {
  ensureDataDir();
  
  if (fs.existsSync(paramsFile)) {
    try {
      paramsStore = JSON.parse(fs.readFileSync(paramsFile, 'utf-8'));
    } catch {
      paramsStore = [];
    }
  }
  
  if (fs.existsSync(snapshotsFile)) {
    try {
      snapshotsStore = JSON.parse(fs.readFileSync(snapshotsFile, 'utf-8'));
    } catch {
      snapshotsStore = [];
    }
  }
}

function saveParams() {
  ensureDataDir();
  fs.writeFileSync(paramsFile, JSON.stringify(paramsStore, null, 2));
}

function saveSnapshots() {
  ensureDataDir();
  fs.writeFileSync(snapshotsFile, JSON.stringify(snapshotsStore, null, 2));
}

export function initDatabase() {
  loadData();
  console.log('Database initialized successfully');
}

export function insertOceanParams(params: OceanParams): number {
  const id = paramsStore.length > 0 ? Math.max(...paramsStore.map(p => p.id)) + 1 : 1;
  const stored: StoredOceanParams = {
    ...params,
    id,
    createdAt: new Date().toISOString(),
  };
  paramsStore.push(stored);
  saveParams();
  return id;
}

export function getOceanParams(id: number): StoredOceanParams | undefined {
  return paramsStore.find(p => p.id === id);
}

export function getAllOceanParams(): StoredOceanParams[] {
  return [...paramsStore];
}

export function insertSnapshot(snapshot: Omit<Snapshot, 'id'>): number {
  const id = snapshotsStore.length > 0 ? Math.max(...snapshotsStore.map(s => s.id)) + 1 : 1;
  const stored: StoredSnapshot = {
    ...snapshot,
    id,
  };
  snapshotsStore.push(stored);
  saveSnapshots();
  return id;
}

export function getSnapshot(id: number): StoredSnapshot | undefined {
  return snapshotsStore.find(s => s.id === id);
}

export function getAllSnapshots(): StoredSnapshot[] {
  return [...snapshotsStore].sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function deleteSnapshot(id: number): boolean {
  const index = snapshotsStore.findIndex(s => s.id === id);
  if (index !== -1) {
    snapshotsStore.splice(index, 1);
    saveSnapshots();
    return true;
  }
  return false;
}

